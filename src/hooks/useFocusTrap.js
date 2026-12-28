import { useEffect, useRef } from 'react'

// ─────────────────────────────────────────────────────────────────────────────
// HOOK: useFocusTrap
// Prende o foco dentro de um container enquanto isActive=true.
// WCAG 2.1 critério 2.4.3 (Focus Order) — obrigatório em modais.
// Restaura o foco no elemento que estava ativo antes de abrir o modal.
// ─────────────────────────────────────────────────────────────────────────────
export function useFocusTrap(isActive, onEscape) {
  const containerRef = useRef(null)

  useEffect(() => {
    if (!isActive || !containerRef.current) return

    // Lista lida a cada Tab: os botões do modal podem mudar enquanto ele está aberto
    const listar = () => Array.from(
      containerRef.current?.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), ' +
          'select:not([disabled]), textarea:not([disabled]), ' +
          '[tabindex]:not([tabindex="-1"])'
      ) ?? []
    )
    const previouslyFocused = document.activeElement

    // setTimeout 0 garante que o foco só mova após o DOM estar pintado
    const focusTimer = setTimeout(() => listar()[0]?.focus(), 0)

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onEscape?.()
        return
      }
      if (e.key !== 'Tab') return
      const focusable = listar()
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault()
          last?.focus()
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault()
          first?.focus()
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      clearTimeout(focusTimer)
      document.removeEventListener('keydown', handleKeyDown)
      // Devolve foco ao elemento que estava ativo antes de abrir o modal
      previouslyFocused?.focus()
    }
  }, [isActive, onEscape])

  return containerRef
}
