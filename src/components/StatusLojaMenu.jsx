import React, { useEffect, useRef, useState } from 'react'

// Botão "Loja aberta ▾": mostra como o cliente vê a loja e deixa abrir, pausar ou fechar sem ir ao painel.
// Grava direto (é um ajuste rápido) e o quadro mostra "Desfazer" no aviso.

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

const horarioDeHoje = (horarios) => {
  const hoje = (horarios || []).find(h => h.dia === DIAS[new Date().getDay()])
  const periodos = hoje?.periodos?.length ? hoje.periodos : (hoje?.inicio ? [hoje] : [])
  return periodos.length ? periodos.map(p => `${p.inicio}–${p.fim}`).join(', ') : 'sem horário hoje'
}

const hora = (data) => data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
// Pausa que termina em outro dia (pausa programada, férias): a data junto, senão "até 08:00" engana
const quando = (data) => {
  const d = new Date(data)
  if (d.toDateString() === new Date().toDateString()) return hora(d)
  return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${hora(d)}`
}
const quandoPorExtenso = (data) => {
  const d = new Date(data)
  const dia = d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '')
  return `${dia} às ${hora(d)}`
}

export function rotuloStatusLoja(statusLoja) {
  if (!statusLoja) return 'Carregando…'
  if (statusLoja.estado === 'aberta') return 'Loja aberta'
  if (statusLoja.estado === 'pausada') return statusLoja.pausaAte ? `Pausada até ${quando(statusLoja.pausaAte)}` : 'Loja pausada'
  return 'Loja fechada'
}

export default function StatusLojaMenu({ statusLoja, modo, horarios, onAlterar }) {
  const [aberto, setAberto] = useState(false)
  const [salvando, setSalvando] = useState(null)
  const [confirmarFechar, setConfirmarFechar] = useState(false)
  const [confirmarEncerrar, setConfirmarEncerrar] = useState(null) // 'auto' | 'aberto' durante a pausa programada
  const caixaRef = useRef(null)

  useEffect(() => {
    if (!aberto) { setConfirmarFechar(false); setConfirmarEncerrar(null); return }
    const fora = (e) => { if (!caixaRef.current?.contains(e.target)) setAberto(false) }
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setAberto(false) } }
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', esc, true)
    return () => {
      document.removeEventListener('mousedown', fora)
      document.removeEventListener('keydown', esc, true)
    }
  }, [aberto])

  const estado = statusLoja?.estado
  const cor = estado === 'aberta'
    ? { dot: 'bg-emerald-500', box: 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100' }
    : estado === 'pausada'
      ? { dot: 'bg-orange-500', box: 'border-orange-200 bg-orange-50 text-orange-800 hover:bg-orange-100' }
      : { dot: 'bg-gray-400', box: 'border-gray-300 bg-gray-100 text-gray-700 hover:bg-gray-200' }

  const escolher = async (novoModo, minutos) => {
    if (salvando) return
    setSalvando(`${novoModo}${minutos || ''}`)
    try {
      const ok = await onAlterar(novoModo, minutos)
      if (ok) setAberto(false)
    } finally {
      setSalvando(null)
    }
  }

  const modoAtual = modo || 'auto'
  const ocupado = Boolean(salvando)
  // Pausa programada no painel (férias, feriado): seguir o horário ou abrir encerram a pausa, então confirma
  const programada = statusLoja?.programada || null
  const escolherOuConfirmar = (novoModo) => (programada ? setConfirmarEncerrar(novoModo) : escolher(novoModo))
  const icone = (chave, normal) => (salvando === chave ? 'fa-spinner fa-spin' : normal)
  return (
    <div className="relative" ref={caixaRef}>
      <button
        type="button"
        onClick={() => setAberto(v => !v)}
        disabled={!statusLoja}
        className={`inline-flex h-9 items-center gap-2 rounded-full border px-3 text-sm font-bold transition-colors ${cor.box}`}
        aria-haspopup="menu"
        aria-expanded={aberto}
        title="Abrir, pausar ou fechar a loja para os clientes"
      >
        <span className={`w-2 h-2 rounded-full ${cor.dot}`} aria-hidden="true" />
        <span aria-live="polite">{rotuloStatusLoja(statusLoja)}</span>
        {statusLoja?.manual && estado !== 'pausada' && (
          <span className="text-[11px] font-bold uppercase tracking-wide opacity-80">manual</span>
        )}
        <i className={`fas fa-chevron-down text-[10px] transition-transform ${aberto ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {aberto && (
        <div
          role="menu"
          className="absolute left-0 top-full mt-2 w-80 rounded-xl border border-gray-200 bg-white p-1.5 shadow-xl z-50"
        >
          <p className="px-3 pt-2 pb-1.5 text-[11px] font-bold uppercase tracking-wide text-gray-400">
            Como os clientes veem a loja
          </p>
          {programada && (
            <div className="m-1 rounded-lg border border-orange-200 bg-orange-50 p-3">
              <p className="text-sm font-bold text-orange-800">
                <i className="fas fa-calendar-xmark mr-1.5" aria-hidden="true" />Em pausa programada
              </p>
              <p className="mt-0.5 text-xs text-orange-800">
                Volta ao horário {quandoPorExtenso(programada.fim)}. Para mudar a data, use o painel.
              </p>
            </div>
          )}
          {confirmarEncerrar && (
            <div className="m-1 rounded-lg border border-orange-200 bg-white p-3">
              <p className="text-sm font-bold text-gray-900">Encerrar a pausa programada?</p>
              <p className="mt-0.5 text-xs text-gray-600">
                {confirmarEncerrar === 'aberto' ? 'A loja abre agora para os clientes.' : 'A loja volta a abrir e fechar pelo horário a partir de agora.'}
              </p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmarEncerrar(null)}
                  className="h-10 flex-1 rounded-lg border border-gray-300 bg-white text-sm font-bold text-gray-700 hover:bg-gray-50"
                >
                  Manter a pausa
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => escolher(confirmarEncerrar)}
                  disabled={ocupado}
                  className="h-10 flex-1 rounded-lg bg-[#7c3aed] text-sm font-black text-white hover:bg-[#6d28d9] disabled:opacity-60"
                >
                  {salvando === confirmarEncerrar ? <i className="fas fa-spinner fa-spin" aria-hidden="true" /> : 'Encerrar pausa'}
                </button>
              </div>
            </div>
          )}
          {/* Seguir o horário */}
          <button
            type="button"
            role="menuitem"
            onClick={() => escolherOuConfirmar('auto')}
            disabled={ocupado}
            className={`w-full flex items-start gap-3 rounded-lg px-3 py-2.5 text-left disabled:opacity-60 ${modoAtual === 'auto' ? 'bg-[#7c3aed]/10' : 'hover:bg-gray-50'}`}
          >
            <i className={`fas ${icone('auto', 'fa-clock')} mt-0.5 w-4 text-center text-gray-600`} aria-hidden="true" />
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-semibold text-gray-900">Seguir o horário</span>
              <span className="block text-xs text-gray-600">Abre e fecha sozinha · hoje {horarioDeHoje(horarios)}</span>
            </span>
            {modoAtual === 'auto' && <i className="fas fa-check mt-1 text-[#7c3aed] text-xs" aria-label="Atual" />}
          </button>

          {/* Pausar: três durações numa linha; volta sozinha. Na pausa programada não cabe outra pausa */}
          {!programada && (
          <div className="flex items-start gap-3 rounded-lg px-3 py-2.5">
            <i className="fas fa-pause mt-0.5 w-4 text-center text-gray-600" aria-hidden="true" />
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-semibold text-gray-900">Pausar</span>
              <span className="block text-xs text-gray-600">Volta sozinha no fim do tempo</span>
              <span className="mt-2 flex gap-2">
                {[15, 30, 60].map(min => (
                  <button
                    key={min}
                    type="button"
                    role="menuitem"
                    onClick={() => escolher('pausado', min)}
                    disabled={ocupado}
                    className="h-10 flex-1 rounded-lg border border-gray-300 bg-white text-sm font-bold text-gray-800 hover:border-orange-400 hover:bg-orange-50 disabled:opacity-60"
                  >
                    {salvando === `pausado${min}` ? <i className="fas fa-spinner fa-spin" aria-hidden="true" /> : (min === 60 ? '1 h' : `${min} min`)}
                  </button>
                ))}
              </span>
            </span>
          </div>
          )}

          {/* Fechar até eu abrir: não volta sozinha, então pede confirmação */}
          {confirmarFechar ? (
            <div className="m-1 rounded-lg border border-red-200 bg-red-50 p-3">
              <p className="text-sm font-bold text-red-800">Fechar a loja até você abrir de novo?</p>
              <p className="mt-0.5 text-xs text-red-800">Ela não abre pelo horário. Os clientes não conseguem pedir.</p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmarFechar(false)}
                  className="h-10 flex-1 rounded-lg border border-gray-300 bg-white text-sm font-bold text-gray-700 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => escolher('fechado')}
                  disabled={ocupado}
                  className="h-10 flex-1 rounded-lg bg-red-600 text-sm font-black text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {salvando === 'fechado' ? <i className="fas fa-spinner fa-spin" aria-hidden="true" /> : 'Fechar loja'}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              role="menuitem"
              onClick={() => setConfirmarFechar(true)}
              disabled={ocupado}
              className={`w-full flex items-start gap-3 rounded-lg px-3 py-2.5 text-left disabled:opacity-60 ${modoAtual === 'fechado' ? 'bg-red-50' : 'hover:bg-gray-50'}`}
            >
              <i className="fas fa-lock mt-0.5 w-4 text-center text-red-600" aria-hidden="true" />
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-semibold text-red-700">Fechar até eu abrir</span>
                <span className="block text-xs text-gray-600">Não abre pelo horário: lembre de voltar</span>
              </span>
              {modoAtual === 'fechado' && <i className="fas fa-check mt-1 text-red-600 text-xs" aria-label="Atual" />}
            </button>
          )}

          {estado !== 'aberta' && (
            <button
              type="button"
              role="menuitem"
              onClick={() => escolherOuConfirmar('aberto')}
              disabled={ocupado}
              className="w-full flex items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-gray-50 disabled:opacity-60"
            >
              <i className={`fas ${icone('aberto', 'fa-door-open')} mt-0.5 w-4 text-center text-gray-600`} aria-hidden="true" />
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-semibold text-gray-900">Abrir agora</span>
                <span className="block text-xs text-gray-600">Mesmo fora do horário, até mudar aqui</span>
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}
