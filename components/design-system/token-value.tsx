"use client"

import { useSyncExternalStore } from "react"

const never = () => () => {}

/** O navegador devolve 2.75rem e .15s; na página fica 44px e 150ms. */
function readable(value: string) {
  const [, n, unit] = /^([\d.]+)(rem|s)$/.exec(value) ?? []
  if (unit === "rem") return `${Number(n) * 16}px`
  if (unit === "s") return `${Math.round(Number(n) * 1000)}ms`
  return value
}

/** Valor atual de uma variável de CSS. Muda sozinho quando globals.css muda. */
export function TokenValue({ name }: { name: string }) {
  const value = useSyncExternalStore(
    never,
    () => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim(),
    () => ""
  )
  return <span className="tabular-nums">{readable(value)}</span>
}
