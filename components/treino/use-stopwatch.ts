"use client"

import { useEffect, useState } from "react"

import type { StopwatchState } from "@/lib/workout-draft"

/**
 * Cronômetro baseado no relógio (não em ticks), para não atrasar quando o
 * iPhone deixa a aba em segundo plano. Aceita um estado inicial para voltar
 * de um rascunho salvo (página recarregada no meio do treino).
 */
export function useStopwatch(initial?: StopwatchState | null) {
  const [startedAt, setStartedAt] = useState<number | null>(initial?.startedAt ?? null)
  /** Primeira vez que o cronômetro foi iniciado (início do treino). */
  const [firstStartedAt, setFirstStartedAt] = useState<number | null>(initial?.firstStartedAt ?? null)
  const [accumulated, setAccumulated] = useState(initial?.accumulated ?? 0)
  const [now, setNow] = useState(() => Date.now())

  const running = startedAt !== null

  useEffect(() => {
    if (!running) return
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [running])

  const ms = accumulated + (startedAt !== null ? Math.max(0, now - startedAt) : 0)
  const seconds = Math.floor(ms / 1000)
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const pad = (n: number) => String(n).padStart(2, "0")
  const label = h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`

  return {
    running,
    seconds,
    firstStartedAt,
    label,
    /** Estado cru, para salvar no rascunho. */
    state: { startedAt, firstStartedAt, accumulated } satisfies StopwatchState,
    start: () => {
      const t = Date.now()
      setNow(t)
      setStartedAt(t)
      setFirstStartedAt((first) => first ?? t)
    },
    /** `at`: pausa retroativa (ex.: inatividade detectada depois que o celular desbloqueou). */
    pause: (at?: number) => {
      if (startedAt === null) return
      const end = Math.max(startedAt, Math.min(at ?? Date.now(), Date.now()))
      setAccumulated((a) => a + (end - startedAt))
      setStartedAt(null)
      setNow(Date.now())
    },
    reset: () => {
      setStartedAt(null)
      setAccumulated(0)
      setFirstStartedAt(null)
    },
  }
}
