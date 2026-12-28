import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lerEstado, planoTemWhatsapp, acompanharConexao } from './whatsappLoja.js'

// Servidor de mentira: `passos` são os status respondidos em ordem (o último se repete).
// O relógio anda `salto` ms a cada consulta, sem esperar de verdade.
function rodar(passos, { qr = () => ({ qr: 'data:A', at: 1 }), connect = () => ({ status: 200, body: { status: 'INITIALIZING' } }), salto = 2000 } = {}) {
  let relogio = 0
  let i = 0
  const chamadas = []
  const fases = []
  const resposta = ({ status = 200, body }) => ({ ok: status < 400, status, json: async () => body })
  return new Promise((ok) => {
    const parar = acompanharConexao({
      esperar: 0,
      agora: () => relogio,
      buscar: async (rota, op) => {
        chamadas.push(`${op?.method || 'GET'} ${rota}`)
        if (rota.endsWith('/connect')) return resposta(connect(chamadas.filter((c) => c.startsWith('POST')).length))
        if (rota.endsWith('/qr')) return resposta({ body: qr(i) })
        relogio += salto
        const passo = passos[Math.min(i++, passos.length - 1)]
        if (passo === 'REDE') throw new TypeError('Failed to fetch')
        return resposta({ body: { status: passo, connected: passo === 'READY' } })
      },
      aoMudar: (e) => {
        fases.push(e)
        if (['conectado', 'expirado', 'erro'].includes(e.fase)) setTimeout(() => { parar(); ok({ fases: fases.map((f) => f.fase), detalhes: fases, chamadas }) }, 15)
      },
    })
  })
}

test('estado: sem sessão no servidor (UNKNOWN) é parado, e só READY é conectado', () => {
  for (const s of ['UNKNOWN', 'DISCONNECTED', 'ERROR', 'AUTH_FAILURE', undefined]) assert.equal(lerEstado({ status: s }), 'parado')
  for (const s of ['INITIALIZING', 'AUTHENTICATED', 'LOADING']) assert.equal(lerEstado({ status: s }), 'andamento')
  assert.equal(lerEstado({ status: 'QR_RECEIVED' }), 'qr')
  assert.equal(lerEstado({ status: 'READY' }), 'conectado')
})

test('plano: mesma regra do painel', () => {
  assert.equal(planoTemWhatsapp({ status: 'ativo', plano: 'nexbot' }), true)
  assert.equal(planoTemWhatsapp({ status: 'trial', plano: 'professional' }), true)
  assert.equal(planoTemWhatsapp({ status: 'ativo', plano: 'professional' }), false)
})

test('caminho feliz: código, leitura, conectado, e nada mais é consultado', async () => {
  const r = await rodar(['INITIALIZING', 'QR_RECEIVED', 'QR_RECEIVED', 'LOADING', 'READY'])
  assert.deepEqual(r.fases, ['iniciando', 'qr', 'conectando', 'conectado'])
  assert.equal(r.chamadas.at(-1), 'GET /restaurant/status')
  assert.equal(r.chamadas.filter((c) => c.startsWith('POST')).length, 1)
  assert.ok(!r.chamadas.some((c) => c.includes('disconnect')))
})

test('código renovado aparece no lugar do antigo', async () => {
  const r = await rodar(['QR_RECEIVED', 'QR_RECEIVED', 'READY'], { qr: (i) => ({ qr: `data:${i}`, at: i }) })
  assert.deepEqual(r.detalhes.filter((d) => d.fase === 'qr').map((d) => d.qr), ['data:1', 'data:2'])
})

test('servidor desistiu do código (UNKNOWN depois do QR): expirado', async () => {
  assert.deepEqual((await rodar(['QR_RECEIVED', 'UNKNOWN'])).fases, ['iniciando', 'qr', 'expirado'])
})

test('mesmo código por mais de 90 s: expirado, não fica um código morto na tela', async () => {
  assert.equal((await rodar(['QR_RECEIVED'], { salto: 10_000 })).fases.at(-1), 'expirado')
})

test('sessão antiga recusada: pede de novo sozinho, mesmo com o servidor ocupado (409)', async () => {
  const r = await rodar(['DISCONNECTED', 'UNKNOWN', 'UNKNOWN', 'UNKNOWN', 'UNKNOWN', 'UNKNOWN', 'QR_RECEIVED', 'READY'], { connect: (n) => (n === 2 ? { status: 409, body: { error: 'x' } } : { body: { status: 'INITIALIZING' } }) })
  assert.deepEqual(r.fases, ['iniciando', 'qr', 'conectado'])
  assert.equal(r.chamadas.filter((c) => c.startsWith('POST')).length, 3)
})

test('erros: servidor cheio, parado para sempre e rede fora, sem texto técnico', async () => {
  const cheio = await rodar(['UNKNOWN'], { connect: () => ({ status: 503, body: { error: 'Limite de 4 WhatsApps de lojas atingido' } }) })
  assert.match(cheio.detalhes.at(-1).erro, /Espere 1 minuto/)
  assert.equal((await rodar(['UNKNOWN'])).fases.at(-1), 'erro')
  assert.match((await rodar(['REDE'])).detalhes.at(-1).erro, /internet/)
})

test('uma falha de rede no meio não derruba o código da tela', async () => {
  assert.deepEqual((await rodar(['QR_RECEIVED', 'REDE', 'QR_RECEIVED', 'READY'])).fases, ['iniciando', 'qr', 'conectado'])
})
