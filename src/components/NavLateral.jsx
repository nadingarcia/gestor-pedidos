import React from 'react'
import { SimboloNexfood } from './LogoNexfood'

// Barra lateral fixa do gestor: ícone com o nome embaixo, para o dono achar sem adivinhar o ícone.
// Os atalhos do painel abrem no navegador (o Electron manda links https para o navegador padrão).
const PAINEL = 'https://painel.nexfood.app/'
const SUPORTE = 'https://wa.me/5511968337522?text=' + encodeURIComponent('Olá, preciso de ajuda com o Gestor de Pedidos NexFood.')

const base = 'w-full flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-semibold leading-tight transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7c3aed]/40'
const normal = `${base} text-gray-500 hover:bg-gray-100 hover:text-gray-900`
const ativo = `${base} bg-[#7c3aed]/10 text-[#6d28d9]`

function Item({ icon, label, title, active = false, href, onClick, buttonRef, ...rest }) {
  const conteudo = (
    <>
      <i className={`${icon.startsWith('fa-brands') ? icon : `fas ${icon}`} text-[17px]`} aria-hidden="true" />
      <span>{label}</span>
    </>
  )
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={`${normal} relative`} title={`${title} (abre no navegador)`}>
        {conteudo}
        {/* Sinal de que sai do gestor e abre o navegador */}
        <i className="fas fa-arrow-up-right-from-square absolute right-2 top-2 text-[9px] text-gray-400" aria-hidden="true" />
      </a>
    )
  }
  return (
    <button ref={buttonRef} type="button" onClick={onClick} className={active ? ativo : normal} title={title} {...rest}>
      {conteudo}
    </button>
  )
}

export default function NavLateral({
  configAberta,
  onConfiguracoes,
  configButtonRef,
  onAtualizar,
  telaCheia,
  onTelaCheia,
}) {
  return (
    <nav
      className="w-[84px] shrink-0 h-full bg-white border-r border-gray-200 flex flex-col items-center px-2 py-3 gap-1 overflow-y-auto"
      aria-label="Menu do gestor"
    >
      <div className="w-10 h-10 mb-2 rounded-xl bg-[#7c3aed] flex items-center justify-center shadow-sm shrink-0" aria-hidden="true">
        <SimboloNexfood className="h-5 w-6 text-white" />
      </div>

      <Item icon="fa-receipt" label="Pedidos" title="Pedidos de hoje" active={!configAberta} aria-current={!configAberta ? 'page' : undefined} onClick={() => configAberta && onConfiguracoes()} />
      <Item icon="fa-table-columns" label="Painel" title="Abrir o painel no navegador" href={PAINEL} />
      <Item icon="fa-utensils" label="Cardápio" title="Abrir o cardápio no painel (pausar produto, preços)" href={`${PAINEL}#produtos`} />
      <Item icon="fa-chart-line" label="Relatórios" title="Abrir os relatórios no painel" href={`${PAINEL}#relatorios`} />

      <div className="flex-1" />

      <Item icon="fa-brands fa-whatsapp" label="Suporte" title="Falar com o suporte NexFood no WhatsApp" href={SUPORTE} />
      <Item icon="fa-rotate-right" label="Sincronizar" title="Buscar os pedidos agora no servidor" onClick={onAtualizar} />
      <Item
        icon={telaCheia ? 'fa-compress' : 'fa-expand'}
        label={telaCheia ? 'Sair da tela cheia' : 'Tela cheia'}
        title={telaCheia ? 'Sair da tela cheia' : 'Usar a tela inteira'}
        onClick={onTelaCheia}
      />
      <Item
        icon="fa-gear"
        label="Configurações"
        title="Impressora, aceite automático, som e conta"
        active={configAberta}
        onClick={onConfiguracoes}
        buttonRef={configButtonRef}
        aria-expanded={configAberta}
        aria-controls="sidebar-configuracoes"
      />
    </nav>
  )
}
