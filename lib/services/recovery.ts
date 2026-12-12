import type { DailyCheckIn, HealthDaily } from "@/generated/prisma/client"
import { prisma } from "@/lib/db"
import { addDays, APP_TIMEZONE, dateFromKey, dayKey, dayMonthLabel } from "@/lib/dates"
import { formatNumber, formatSleep } from "@/lib/format"

/**
 * Prontidão e alertas de recuperação a partir do Apple Health (sono, VFC e FC
 * de repouso comparados às médias de 7 e 28 dias do próprio atleta) somados
 * ao check-in do dia (disposição, dor muscular, qualidade do sono).
 */

/** Uma noite com menos que isso, ou eficiência abaixo de POOR_EFFICIENCY, é "ruim". */
export const POOR_SLEEP_MIN = 6 * 60
export const POOR_EFFICIENCY = 85
export const SLEEP_TARGET_MIN = 8 * 60
/** FC de repouso este tanto acima da média de 28 dias dispara o alerta. */
export const RHR_ALERT_BPM = 5
/** Mínimo de dias na média antes de comparar VFC e FC de repouso. */
const MIN_BASELINE_DAYS = 7

type HealthRow = Pick<
  HealthDaily,
  | "date"
  | "sleepMinutes"
  | "deepMinutes"
  | "remMinutes"
  | "coreMinutes"
  | "awakeMinutes"
  | "inBedMinutes"
  | "sleepEfficiency"
  | "sleepStart"
  | "sleepEnd"
  | "hrvMs"
  | "restingHr"
  | "sources"
  | "updatedAt"
>

type CheckInRow = Pick<DailyCheckIn, "sleepMinutes" | "sleepQuality" | "soreness" | "energy" | "hrvMs" | "restingHr">

export type Baseline = { mean: number; sd: number; n: number } | null

/** Média e desvio dos valores no intervalo de dias [fromKey, toKey]. */
export function baseline(rows: HealthRow[], pick: (r: HealthRow) => number | null, fromKey: string, toKey: string): Baseline {
  const values = rows
    .filter((r) => {
      const k = r.date.toISOString().slice(0, 10)
      return k >= fromKey && k <= toKey
    })
    .map(pick)
    .filter((v): v is number => v !== null)
  if (!values.length) return null
  const mean = values.reduce((a, v) => a + v, 0) / values.length
  const sd = Math.sqrt(values.reduce((a, v) => a + (v - mean) ** 2, 0) / values.length)
  return { mean, sd, n: values.length }
}

const clamp = (v: number) => Math.max(0, Math.min(1, v))
const keyOf = (r: { date: Date }) => r.date.toISOString().slice(0, 10)

export function isPoorNight(r: Pick<HealthRow, "sleepMinutes" | "sleepEfficiency">) {
  if (r.sleepMinutes === null) return false
  return r.sleepMinutes < POOR_SLEEP_MIN || (r.sleepEfficiency !== null && r.sleepEfficiency < POOR_EFFICIENCY)
}

export type Recovery = ReturnType<typeof computeRecovery>

/**
 * Calcula a prontidão do dia `today`. `rows` = linhas do Apple Health dos
 * últimos ~35 dias (qualquer ordem); `checkIn` = check-in de hoje, se houver.
 */
export function computeRecovery(rows: HealthRow[], checkIn: CheckInRow | null, today: string) {
  const sorted = [...rows].sort((a, b) => keyOf(a).localeCompare(keyOf(b)))
  const todayRow = sorted.find((r) => keyOf(r) === today) ?? null
  const yesterday = addDays(today, -1)

  // Médias anteriores a hoje: 7 dias (tendência curta) e 28 dias (o normal do atleta).
  const hrv28 = baseline(sorted, (r) => r.hrvMs, addDays(today, -28), yesterday)
  const hrv7 = baseline(sorted, (r) => r.hrvMs, addDays(today, -7), yesterday)
  const rhr28 = baseline(sorted, (r) => r.restingHr, addDays(today, -28), yesterday)
  const sleep7 = baseline(sorted, (r) => r.sleepMinutes, addDays(today, -7), yesterday)

  const parts: { key: string; value: number; weight: number }[] = []
  const details: string[] = []

  /* VFC: desvio de hoje em relação ao normal de 28 dias */
  // O Apple Health tem prioridade; sem ele vale o que foi digitado no check-in.
  const hrv = todayRow?.hrvMs ?? checkIn?.hrvMs ?? null
  if (hrv !== null) {
    if (hrv28 && hrv28.n >= MIN_BASELINE_DAYS) {
      const sd = Math.max(hrv28.sd, hrv28.mean * 0.05)
      const z = (hrv - hrv28.mean) / sd
      parts.push({ key: "hrv", value: clamp(0.7 + z * 0.2), weight: 0.3 })
      details.push(`VFC ${formatNumber(hrv, 0)} ms (normal ${formatNumber(hrv28.mean, 0)})`)
    } else details.push(`VFC ${formatNumber(hrv, 0)} ms`)
  }

  /* FC de repouso: bpm acima/abaixo do normal de 28 dias */
  const rhr = todayRow?.restingHr ?? checkIn?.restingHr ?? null
  const rhrDelta = rhr !== null && rhr28 && rhr28.n >= MIN_BASELINE_DAYS ? rhr - rhr28.mean : null
  if (rhr !== null) {
    if (rhrDelta !== null) {
      parts.push({ key: "rhr", value: clamp(0.7 - rhrDelta * 0.1), weight: 0.2 })
      details.push(`FC repouso ${formatNumber(rhr, 0)} bpm (${signed(rhrDelta)})`)
    } else details.push(`FC repouso ${formatNumber(rhr, 0)} bpm`)
  }

  /* Sono: duração (Apple Health ou check-in) e eficiência */
  const sleepMin = todayRow?.sleepMinutes ?? checkIn?.sleepMinutes ?? null
  if (sleepMin !== null) {
    const duration = clamp(sleepMin / SLEEP_TARGET_MIN)
    const eff = todayRow?.sleepEfficiency ?? null
    const value = eff !== null ? duration * 0.75 + clamp((eff - 70) / 20) * 0.25 : duration
    parts.push({ key: "sleep", value, weight: 0.25 })
    details.push(`Sono ${formatSleep(sleepMin)}${eff !== null ? ` · ${Math.floor(eff)}%` : ""}`)
  }

  /* Check-in: como o atleta se sente */
  if (checkIn?.sleepQuality != null) parts.push({ key: "sleepQuality", value: (checkIn.sleepQuality - 1) / 4, weight: 0.1 })
  if (checkIn?.energy != null) parts.push({ key: "energy", value: (checkIn.energy - 1) / 4, weight: 0.15 })
  if (checkIn?.soreness != null) {
    parts.push({ key: "soreness", value: 1 - checkIn.soreness / 10, weight: 0.15 })
    details.push(`Dor muscular ${checkIn.soreness}/10`)
  }

  const total = parts.reduce((a, p) => a + p.weight, 0)
  const score = total ? Math.round((parts.reduce((a, p) => a + p.value * p.weight, 0) / total) * 100) : null

  /* Alertas */
  const alerts: string[] = []
  if (rhrDelta !== null && rhrDelta >= RHR_ALERT_BPM) {
    alerts.push(`FC de repouso ${formatNumber(rhrDelta, 0)} bpm acima da sua média de 28 dias: sinal de cansaço, estresse ou doença chegando.`)
  }
  const lastThree = [0, 1, 2].map((i) => sorted.find((r) => keyOf(r) === addDays(today, -i)))
  if (lastThree.every((r) => r && r.sleepMinutes !== null && isPoorNight(r))) {
    alerts.push("3 noites ruins seguidas (menos de 6h ou eficiência abaixo de 85%): segure a intensidade.")
  }
  if (hrv !== null && hrv28 && hrv28.n >= MIN_BASELINE_DAYS && hrv < hrv28.mean - 1.5 * Math.max(hrv28.sd, hrv28.mean * 0.05)) {
    alerts.push("VFC bem abaixo do seu normal hoje.")
  }

  /* Última noite registrada (hoje ou a mais recente) */
  const lastNight = [...sorted].reverse().find((r) => r.sleepMinutes !== null) ?? null
  const lastSync = sorted.reduce<Date | null>((m, r) => (!m || r.updatedAt > m ? r.updatedAt : m), null)

  return {
    score,
    usesHealth: parts.some((p) => ["hrv", "rhr"].includes(p.key)) || todayRow?.sleepMinutes != null,
    details,
    alerts,
    lastNight: lastNight && {
      key: keyOf(lastNight),
      label: keyOf(lastNight) === today ? "Última noite" : `Noite de ${dayMonthLabel(addDays(keyOf(lastNight), -1))}`,
      sleepMinutes: lastNight.sleepMinutes!,
      efficiency: lastNight.sleepEfficiency,
      deep: lastNight.deepMinutes,
      rem: lastNight.remMinutes,
      core: lastNight.coreMinutes,
      awake: lastNight.awakeMinutes,
      bedtime: clock(lastNight.sleepStart),
      wake: clock(lastNight.sleepEnd),
      source: ((lastNight.sources as Record<string, string> | null) ?? {}).sleep ?? null,
      poor: isPoorNight(lastNight),
    },
    averages: {
      sleep7: sleep7 ? Math.round(sleep7.mean) : null,
      hrv7: hrv7 ? Math.round(hrv7.mean) : null,
      hrv28: hrv28 && hrv28.n >= MIN_BASELINE_DAYS ? Math.round(hrv28.mean) : null,
      rhr28: rhr28 && rhr28.n >= MIN_BASELINE_DAYS ? Math.round(rhr28.mean) : null,
    },
    today: { hrv, rhr, rhrDelta },
    /** Última leitura de cada um, para quando hoje ainda não tem (o Watch nem sempre mede). */
    latest: {
      hrv: latestOf(sorted, (r) => r.hrvMs),
      rhr: latestOf(sorted, (r) => r.restingHr),
    },
    lastSync: lastSync ? `${dayMonthLabel(dayKey(lastSync))} às ${clock(lastSync)}` : null,
  }
}

function latestOf(rows: HealthRow[], pick: (r: HealthRow) => number | null) {
  for (let i = rows.length - 1; i >= 0; i--) {
    const v = pick(rows[i])
    if (v !== null) return { value: Math.round(v), day: dayMonthLabel(keyOf(rows[i])) }
  }
  return null
}

function signed(n: number) {
  const r = Math.round(n)
  return r > 0 ? `+${r}` : r < 0 ? `−${Math.abs(r)}` : "na média"
}

function clock(d: Date | null) {
  if (!d) return null
  return new Intl.DateTimeFormat("pt-BR", { timeZone: APP_TIMEZONE, hour: "2-digit", minute: "2-digit" }).format(d)
}

/** Linhas do Apple Health entre dois dias (inclusive). */
export function healthBetween(userId: string, fromKey: string, toKey: string) {
  return prisma.healthDaily.findMany({
    where: { userId, date: { gte: dateFromKey(fromKey), lte: dateFromKey(toKey) } },
    orderBy: { date: "asc" },
  })
}
