// Conexão do WhatsApp da loja vista pelo Gestor. As rotas são as mesmas do painel (NexBot › Conectar
// WhatsApp) e valem só para a loja da sessão: a identidade vai no token, nunca na URL nem no corpo.
export const NEXBOT_URL = 'https://nexbot.nexfood.app'
export const PAINEL_WHATSAPP = 'https://painel.nexfood.app/#whatsapp'

const EM_ANDAMENTO = ['INITIALIZING', 'AUTHENTICATED', 'LOADING']

/**
 * Resposta de `GET /restaurant/status` em uma palavra.
 * 'parado' cobre também UNKNOWN: é o que o servidor responde quando desistiu do QR ou nunca conectou.
 * @returns {'conectado' | 'andamento' | 'qr' | 'parado'}
 */
export function lerEstado(resposta) {
  const status = resposta?.status
  if (resposta?.connected || status === 'READY') return 'conectado'
  if (status === 'QR_RECEIVED') return 'qr'
  return EM_ANDAMENTO.includes(status) ? 'andamento' : 'parado'
}

/** Mensagem para a loja: o texto do servidor é técnico e não aparece na tela. */
export function mensagemDeErro(statusHttp) {
  if (statusHttp === 409 || statusHttp === 503) return 'O sistema está ocupado agora. Espere 1 minuto e tente de novo.'
  if (statusHttp) return 'Não foi possível conectar agora. Tente de novo.'
  return 'Sem resposta do servidor. Confira a internet e tente de novo.'
}

/** O plano da loja inclui o WhatsApp automático? Mesma regra do painel (`planoGating.js`). */
export const planoTemWhatsapp = (assinatura) =>
  assinatura?.status === 'trial' || assinatura?.plano === 'nexbot'

const CONSULTA_MS = 2000
const QR_PARADO_MS = 90 * 1000     // o código se renova a cada 20 a 60 s; o mesmo por mais que isso não vale mais
const SEM_QR_MS = 90 * 1000        // sem código nem conexão
const PEDIR_DE_NOVO_MS = 5000   // parado sem código: insiste por um tempo antes de dar erro
const DESISTIR_MS = 25 * 1000
const FALHAS_SEGUIDAS = 4

/**
 * Pede a conexão e acompanha até conectar, o código expirar ou dar erro. Chama `aoMudar({ fase, qr, erro })`
 * com fase 'iniciando' | 'qr' | 'conectando' | 'conectado' | 'expirado' | 'erro'. Retorna a função para parar.
 *
 * Parar não desconecta nada: `POST /restaurant/disconnect` apagaria a sessão salva. Sem leitura, o
 * servidor desiste sozinho em cerca de 3 minutos.
 */
export function acompanharConexao({ buscar, aoMudar, agora = Date.now, esperar = CONSULTA_MS }) {
  let parado = false
  let timer = null
  let fase = null
  let qrEm = null         // `at` do código mostrado
  let qrVistoEm = 0
  let inicio = agora()
  let falhas = 0
  let pediuEm = 0
  let paradoDesde = null

  const mudar = (nova, extra = {}) => {
    if (parado || (nova === fase && !extra.qr)) return
    fase = nova
    aoMudar({ fase: nova, qr: null, erro: null, ...extra })
  }
  const terminar = (nova, extra) => { mudar(nova, extra); parado = true }

  const pedir = async () => {
    pediuEm = agora()
    const res = await buscar('/restaurant/connect', { method: 'POST' })
    if (res.status === 409) return // sessão anterior ainda sendo encerrada: a consulta pede de novo
    if (!res.ok) { terminar('erro', { erro: mensagemDeErro(res.status) }); return }
    if (lerEstado(await res.json()) === 'conectado') terminar('conectado')
  }

  const consultar = async () => {
    const res = await buscar('/restaurant/status')
    if (!res.ok) throw new Error(`status ${res.status}`)
    const estado = lerEstado(await res.json())
    if (parado) return
    if (estado === 'conectado') return terminar('conectado')

    if (estado === 'qr') {
      const resQr = await buscar('/restaurant/qr')
      if (!resQr.ok) throw new Error(`qr ${resQr.status}`)
      const { qr, at } = await resQr.json()
      if (parado || !qr) return
      if (fase !== 'qr' || at !== qrEm) {
        qrEm = at
        qrVistoEm = agora()
        mudar('qr', { qr })
      } else if (agora() - qrVistoEm > QR_PARADO_MS) terminar('expirado')
      return
    }

    if (estado === 'andamento') {
      paradoDesde = null
      if (fase === 'qr') { inicio = agora(); mudar('conectando') } // o celular leu o código
      if (agora() - inicio > SEM_QR_MS) terminar('erro', { erro: 'Está demorando mais que o normal. Tente de novo.' })
      return
    }

    // Parado depois de mostrar o código: acabou o tempo para ler
    if (qrEm !== null && fase === 'qr') return terminar('expirado')
    // Sessão antiga recusada pelo WhatsApp: o servidor a descarta e o pedido seguinte já traz o código
    paradoDesde ??= agora()
    if (agora() - paradoDesde > DESISTIR_MS) return terminar('erro', { erro: mensagemDeErro(500) })
    if (agora() - pediuEm >= PEDIR_DE_NOVO_MS) return pedir()
  }

  const rodar = async (passo) => {
    try {
      await passo()
      falhas = 0
    } catch {
      falhas += 1
      if (passo === pedir || falhas >= FALHAS_SEGUIDAS) terminar('erro', { erro: mensagemDeErro() })
    }
    if (!parado) timer = setTimeout(() => rodar(consultar), esperar)
  }

  mudar('iniciando')
  // No próximo ciclo: abrir e fechar no mesmo instante não chega a pedir nada ao servidor
  timer = setTimeout(() => rodar(pedir), 0)
  return () => { parado = true; clearTimeout(timer) }
}
