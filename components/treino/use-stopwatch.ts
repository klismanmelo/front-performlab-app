"use client"

import { useEffect, useState } from "react"

/**
 * Cronômetro baseado no relógio (não em ticks), para não atrasar quando o
 * iPhone deixa a aba em segundo plano.
 */
export function useStopwatch() {
  const [startedAt, setStartedAt] = useState<number | null>(null)
  /** Primeira vez que o cronômetro foi iniciado (início do treino). */
  const [firstStartedAt, setFirstStartedAt] = useState<number | null>(null)
  const [accumulated, setAccumulated] = useState(0)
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
    start: () => {
      const t = Date.now()
      setNow(t)
      setStartedAt(t)
      setFirstStartedAt((first) => first ?? t)
    },
    pause: () => {
      if (startedAt === null) return
      setAccumulated((a) => a + (Date.now() - startedAt))
      setStartedAt(null)
    },
    reset: () => {
      setStartedAt(null)
      setAccumulated(0)
      setFirstStartedAt(null)
    },
  }
}
