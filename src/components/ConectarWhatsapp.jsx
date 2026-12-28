// Saída para o WhatsApp desconectado sem sair do Gestor: a faixa com o botão e a janela com o QR Code.
// O painel (NexBot › Conectar WhatsApp) segue igual; aqui só conecta, nunca desconecta.
import React, { useEffect, useState } from 'react'
import { apiFetch } from '@utils/apiFetch'
import { useFocusTrap } from '@hooks/useFocusTrap'
import { NEXBOT_URL, PAINEL_WHATSAPP, acompanharConexao } from '@utils/whatsappLoja'

const FECHAR_SOZINHO_MS = 6000

const buscar = (rota, opcoes = {}) => apiFetch(`${NEXBOT_URL}${rota}`, {
  ...opcoes,
  signal: AbortSignal.timeout(opcoes.method === 'POST' ? 30_000 : 8000),
})

export function FaixaWhatsappDesconectado({ onConectar }) {
  return (
    <div className="flex items-center gap-3 border-t border-amber-300 bg-amber-100 px-4 py-2 text-amber-950" role="alert">
      <i className="fab fa-whatsapp shrink-0 text-xl" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-sm font-bold leading-tight">
        WhatsApp desconectado
        <span className="block text-xs font-medium">Os clientes não recebem mensagens automáticas da loja.</span>
      </p>
      <button
        type="button"
        onClick={onConectar}
        className="min-h-10 shrink-0 rounded-lg bg-gray-900 px-4 py-1.5 text-sm font-black text-white hover:bg-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:ring-offset-2"
      >
        Conectar<span className="hidden sm:inline"> WhatsApp</span>
      </button>
    </div>
  )
}

const botaoPrincipal = 'w-full rounded-xl bg-[#7c3aed] py-3 text-base font-black text-white hover:bg-[#6d28d9] focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-300'

function Espera({ titulo, texto }) {
  return (
    <div className="flex flex-col items-center py-10 text-center">
      <i className="fas fa-circle-notch fa-spin mb-4 text-4xl text-[#7c3aed]" aria-hidden="true" />
      <p className="text-lg font-bold text-gray-900">{titulo}</p>
      <p className="mt-1 text-sm text-gray-600">{texto}</p>
    </div>
  )
}

function Aviso({ icone, cor, titulo, texto, botao, onClick }) {
  return (
    <div className="flex flex-col items-center py-4 text-center">
      <span className={`mb-4 flex h-16 w-16 items-center justify-center rounded-full ${cor}`}>
        <i className={`fas ${icone} text-3xl`} aria-hidden="true" />
      </span>
      <p className="text-lg font-bold text-gray-900">{titulo}</p>
      <p className="mb-6 mt-1 text-sm text-gray-700">{texto}</p>
      <button type="button" onClick={onClick} className={botaoPrincipal}>{botao}</button>
    </div>
  )
}

export function ConectarWhatsappModal({ onConectado, onClose }) {
  const [tentativa, setTentativa] = useState(0)
  const [{ fase, qr, erro }, setEstado] = useState({ fase: 'iniciando', qr: null, erro: null })
  const modalRef = useFocusTrap(true, onClose)

  useEffect(() => acompanharConexao({ buscar, aoMudar: setEstado }), [tentativa])

  // Conectou: some a faixa na hora e a janela se fecha, para não cobrir os pedidos sem ninguém por perto
  useEffect(() => {
    if (fase !== 'conectado') return
    onConectado()
    const id = setTimeout(onClose, FECHAR_SOZINHO_MS)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só na troca de fase
  }, [fase])

  const tentarDeNovo = () => setTentativa((n) => n + 1)

  return (
    <div
      ref={modalRef}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-3"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="conectar-whatsapp-titulo"
    >
      <div className="max-h-full w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-5 py-3">
          <h2 id="conectar-whatsapp-titulo" className="text-lg font-bold text-gray-900">Conectar WhatsApp</h2>
          <button
            type="button"
            onClick={onClose}
            className="h-10 w-10 shrink-0 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900"
            aria-label="Fechar"
            title="Fechar (Esc)"
          >
            <i className="fas fa-xmark" aria-hidden="true" />
          </button>
        </div>

        <div className="px-5 py-4" aria-live="polite">
          {fase === 'iniciando' && <Espera titulo="Preparando o QR Code" texto="Leva alguns segundos." />}
          {fase === 'conectando' && <Espera titulo="Conectando" texto="QR Code lido. Deixe o celular com internet." />}

          {fase === 'qr' && (
            <>
              <ol className="list-decimal space-y-1 pl-5 text-sm text-gray-800">
                <li>Pegue o celular com o <strong>WhatsApp da loja</strong>.</li>
                <li>No WhatsApp, abra <strong>Aparelhos conectados</strong>. No Android fica nos três pontinhos; no iPhone, em Configurações.</li>
                <li>Toque em <strong>Conectar aparelho</strong> e aponte para o código.</li>
              </ol>
              {/* No tamanho original da imagem: encolhida, os quadradinhos borram e a câmera custa a ler */}
              <div className="mx-auto mt-3 w-fit max-w-full overflow-hidden rounded-xl border border-gray-300 bg-white">
                <img
                  src={qr}
                  alt="QR Code para conectar o WhatsApp da loja"
                  className="block h-auto max-w-full"
                  style={{ imageRendering: 'pixelated' }}
                />
              </div>
              <p className="mt-2 text-center text-sm text-gray-700">O código troca sozinho. Pode ler o que estiver na tela.</p>
              <p className="mt-2 rounded-lg bg-amber-100 px-3 py-2 text-center text-sm font-semibold text-amber-950 md:hidden">
                Este é o celular da loja? Abra o Gestor em outro aparelho para ler o código.
              </p>
            </>
          )}

          {fase === 'conectado' && (
            <Aviso icone="fa-check" cor="bg-emerald-100 text-emerald-700" titulo="WhatsApp conectado"
              texto="As mensagens automáticas voltaram a funcionar." botao="Pronto" onClick={onClose} />
          )}
          {fase === 'expirado' && (
            <Aviso icone="fa-hourglass-end" cor="bg-amber-100 text-amber-900" titulo="O QR Code venceu"
              texto="Ninguém leu o código a tempo. Gere outro e leia com o celular da loja." botao="Gerar outro QR Code" onClick={tentarDeNovo} />
          )}
          {fase === 'erro' && (
            <Aviso icone="fa-triangle-exclamation" cor="bg-red-100 text-red-700" titulo="Não conectou"
              texto={erro} botao="Tentar de novo" onClick={tentarDeNovo} />
          )}

          {fase !== 'conectado' && (
            <p className="mt-4 border-t border-gray-200 pt-3 text-center text-sm text-gray-700">
              Se preferir,{' '}
              <a href={PAINEL_WHATSAPP} target="_blank" rel="noopener noreferrer" className="font-bold text-[#6d28d9] underline">
                conecte pelo painel
              </a>
              , no menu <strong>NexBot</strong>.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
