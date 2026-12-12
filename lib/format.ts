/** Formatação de números no padrão brasileiro (vírgula decimal). */
export function formatNumber(value: number, maxDecimals = 1) {
  return value.toLocaleString("pt-BR", { maximumFractionDigits: maxDecimals })
}

/** Lê "72,5" ou "72.5" como número; vazio ou inválido vira null. */
export function parseDecimal(value: string): number | null {
  const trimmed = value.trim().replace(",", ".")
  if (!trimmed) return null
  const n = Number(trimmed)
  return Number.isFinite(n) ? n : null
}

/** "7h20", "7:20" ou "7,5" (horas) em minutos. */
export function parseSleep(value: string): number | null {
  const v = value.trim().toLowerCase()
  if (!v) return null
  const match = v.match(/^(\d{1,2})\s*[h:]\s*(\d{1,2})?$/)
  if (match) return Number(match[1]) * 60 + Number(match[2] ?? 0)
  const hours = parseDecimal(v)
  return hours === null ? null : Math.round(hours * 60)
}

export function formatSleep(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`
}

/** 1RM estimado (Epley). Para 1 repetição, a própria carga. */
export function estimateOneRepMax(loadKg: number, reps: number) {
  if (reps <= 1) return loadKg
  return loadKg * (1 + reps / 30)
}
