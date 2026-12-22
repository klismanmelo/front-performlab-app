"use client"

import { useSyncExternalStore } from "react"

/* Última semana que o atleta abriu neste aparelho, para o selo "Novo". */
const KEY = "prime-atleta:resumo-visto"
const EVENT = "prime-atleta:resumo-visto"

function read() {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function markWeekSeen(start: string) {
  const seen = read()
  if (seen && seen >= start) return
  try {
    localStorage.setItem(KEY, start)
    window.dispatchEvent(new Event(EVENT))
  } catch {
    // Sem armazenamento (aba privada): o selo só continua aparecendo.
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange)
  window.addEventListener("storage", onChange)
  return () => {
    window.removeEventListener(EVENT, onChange)
    window.removeEventListener("storage", onChange)
  }
}

/** True quando a semana ainda não foi aberta neste aparelho (false no servidor, para não piscar). */
export function useIsNewWeek(start: string) {
  return useSyncExternalStore(subscribe, () => (read() ?? "") < start, () => false)
}
