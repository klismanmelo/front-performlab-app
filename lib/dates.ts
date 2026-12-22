/**
 * Datas no fuso do atleta. O servidor pode rodar em UTC, então todo cálculo
 * de "hoje" e "esta semana" passa por aqui.
 *
 * Campos `@db.Date` do banco (check-in, medidas) são gravados como meia-noite
 * UTC do dia local: `dateFromKey("2026-12-11")`.
 */
export const APP_TIMEZONE = "America/Sao_Paulo"

const DAY_MS = 24 * 60 * 60 * 1000

/** "YYYY-MM-DD" do dia local de `date`. */
export function dayKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)
}

/** Meia-noite UTC do dia "YYYY-MM-DD" (formato usado nos campos @db.Date). */
export function dateFromKey(key: string): Date {
  return new Date(`${key}T00:00:00.000Z`)
}

export function addDays(key: string, days: number): string {
  return new Date(dateFromKey(key).getTime() + days * DAY_MS).toISOString().slice(0, 10)
}

/** Segunda-feira da semana do dia `key`. */
export function weekStartKey(key: string = dayKey()): string {
  const weekday = dateFromKey(key).getUTCDay() // 0 = domingo
  const diff = weekday === 0 ? -6 : 1 - weekday
  return addDays(key, diff)
}

/** Início do dia local `key` como instante (para comparar com DateTime). */
export function startOfDayInstant(key: string): Date {
  // Descobre o deslocamento do fuso naquele dia (ex.: -03:00).
  const probe = dateFromKey(key)
  const local = new Date(probe.toLocaleString("en-US", { timeZone: APP_TIMEZONE }))
  const utc = new Date(probe.toLocaleString("en-US", { timeZone: "UTC" }))
  const offset = utc.getTime() - local.getTime()
  return new Date(probe.getTime() + offset)
}

export function daysBetween(fromKey: string, toKey: string): number {
  return Math.round((dateFromKey(toKey).getTime() - dateFromKey(fromKey).getTime()) / DAY_MS)
}

const weekdayShort = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]
const weekdayLong = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"]
const months = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
]

export function weekdayShortOf(key: string) {
  return weekdayShort[dateFromKey(key).getUTCDay()]
}

/** "19:44" no fuso do atleta. */
export function timeLabel(date: Date) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: APP_TIMEZONE, hour: "2-digit", minute: "2-digit" }).format(date)
}

/** "Sexta, 11 de dezembro" */
export function longDateLabel(key: string) {
  const d = dateFromKey(key)
  return `${weekdayLong[d.getUTCDay()]}, ${d.getUTCDate()} de ${months[d.getUTCMonth()]}`
}

/** "Sex, 11/12" */
export function shortDateLabel(key: string) {
  const [, m, d] = key.split("-")
  return `${weekdayShortOf(key)}, ${d}/${m}`
}

/** Semana que começa em `start`: "14 a 20 de dezembro" ou "30 de novembro a 6 de dezembro". */
export function weekRangeLabel(start: string) {
  const a = dateFromKey(start)
  const b = dateFromKey(addDays(start, 6))
  const from = a.getUTCMonth() === b.getUTCMonth() ? `${a.getUTCDate()}` : `${a.getUTCDate()} de ${months[a.getUTCMonth()]}`
  return `${from} a ${b.getUTCDate()} de ${months[b.getUTCMonth()]}`
}

/** "11/12" */
export function dayMonthLabel(key: string) {
  const [, m, d] = key.split("-")
  return `${d}/${m}`
}

export function greeting(date: Date = new Date()) {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", { timeZone: APP_TIMEZONE, hour: "numeric", hourCycle: "h23" }).format(date)
  )
  if (hour < 12) return "Bom dia"
  if (hour < 18) return "Boa tarde"
  return "Boa noite"
}
