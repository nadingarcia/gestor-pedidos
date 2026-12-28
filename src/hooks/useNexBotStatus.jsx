// src/hooks/useNexBotStatus.jsx
// Estado do WhatsApp da loja para a tela principal (conectar fica em components/ConectarWhatsapp).
// Com o canal de avisos ligado, o servidor avisa quando o WhatsApp cai ou volta (aviso `nexbot`) e a
// consulta vira reserva de 5 min, para o caso de ele cair inteiro e não conseguir avisar.
// Sem o canal, consulta a cada 60 s. Sempre só com a janela à vista.

import { useState, useEffect, useRef } from 'react'
import { apiFetch } from '@utils/apiFetch'
import { NEXBOT_URL, lerEstado } from '@utils/whatsappLoja'

const POLL_SEM_CANAL_MS = 60_000      // minimizado ninguém vê o selo, então não consulta
const POLL_COM_CANAL_MS = 5 * 60_000  // reserva: o aviso do canal chega antes
const POLL_INSTAVEL_MS = 10_000       // reconectando ou sem resposta: confere logo
// Queda curta volta sozinha em segundos: só depois disso vira "desconectado" com botão
const TOLERANCIA_QUEDA_MS = 30_000

/**
 * @param {{ canalLigado?: boolean, sinal?: number }} opcoes `sinal` muda a cada aviso `nexbot` do canal
 * @returns {'online' | 'offline' | 'reconectando' | 'sem-resposta' | 'checking'}
 */
export function useNexBotStatus({ canalLigado = false, sinal = 0 } = {}) {
  const [status, setStatus] = useState('checking')
  const conferirRef = useRef(null)
  const caiuEmRef = useRef(null)     // só conta para quem já foi visto conectado
  const estavaOnlineRef = useRef(false)

  useEffect(() => {
    let cancelled = false
    let timer = null
    let rodada = 0
    let falhas = 0
    const intervalo = canalLigado ? POLL_COM_CANAL_MS : POLL_SEM_CANAL_MS

    const consultar = async () => {
      try {
        const r = await apiFetch(`${NEXBOT_URL}/restaurant/status`, {
          signal: AbortSignal.timeout(5000),  // não trava a UI
        })
        if (!r.ok) throw new Error(`status ${r.status}`)
        const estado = lerEstado(await r.json())
        falhas = 0
        if (estado === 'conectado') {
          estavaOnlineRef.current = true
          caiuEmRef.current = null
          return 'online'
        }
        if (estado === 'andamento') return 'reconectando'
        if (estado === 'qr') return 'offline'
        if (estavaOnlineRef.current) {
          caiuEmRef.current ??= Date.now()
          if (Date.now() - caiuEmRef.current < TOLERANCIA_QUEDA_MS) return 'reconectando'
        }
        return 'offline'
      } catch {
        // Falha de rede não é WhatsApp desconectado: uma só fica calada, duas viram "sem resposta"
        falhas += 1
        return falhas >= 2 ? 'sem-resposta' : null
      }
    }

    const check = async () => {
      clearTimeout(timer)
      if (document.hidden) return
      const minha = ++rodada
      const novo = await consultar()
      if (cancelled || minha !== rodada) return // chegou resposta mais nova
      if (novo) setStatus(novo)
      const estavel = novo === 'online' || novo === 'offline'
      timer = setTimeout(check, estavel ? intervalo : POLL_INSTAVEL_MS)
    }

    conferirRef.current = check
    // Uma consulta ao abrir, ao voltar para a janela e quando o canal liga ou cai (o intervalo muda junto)
    check()
    document.addEventListener('visibilitychange', check)
    return () => {
      cancelled = true
      conferirRef.current = null
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [canalLigado])

  // O WhatsApp caiu, voltou ou acabou de ser conectado: confere na hora (escondida, confere ao voltar)
  useEffect(() => {
    if (sinal) conferirRef.current?.()
  }, [sinal])

  return status
}
