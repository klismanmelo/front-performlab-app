import type { DailyCheckIn, HealthDaily } from "@/generated/prisma/client"
import { prisma } from "@/lib/db"
import { addDays, APP_TIMEZONE, dateFromKey, dayKey, dayMonthLabel } from "@/lib/dates"
import { formatNumber, formatSleep } from "@/lib/format"

import {
  energyValue,
  hrvTrend,
  hrvValue,
  MIN_BASELINE_DAYS,
  readinessScore,
  RHR_ALERT_BPM,
  rhrStatus,
  rhrValue,
  sleepStatus,
  sleepValue,
  sorenessValue,
  type DayValue,
} from "@/lib/readiness"

/**
 * Prontidão e alertas de recuperação a partir do Apple Health (VFC da noite,
 * FC de repouso e sono, cada um comparado ao normal do próprio atleta) somados
 * ao check-in do dia (disposição e dor muscular). A matemática está em
 * lib/readiness.ts; aqui só se juntam os dados.
 */

/** Uma noite com menos que isso, ou eficiência abaixo de POOR_EFFICIENCY, é "ruim". */
export const POOR_SLEEP_MIN = 6 * 60
export const POOR_EFFICIENCY = 85
export { RHR_ALERT_BPM }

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
  | "hrvNightMs"
  | "restingHr"
  | "sources"
  | "updatedAt"
>

type CheckInRow = Pick<DailyCheckIn, "soreness" | "energy">

const keyOf = (r: { date: Date }) => r.date.toISOString().slice(0, 10)

export function isPoorNight(r: Pick<HealthRow, "sleepMinutes" | "sleepEfficiency">) {
  if (r.sleepMinutes === null) return false
  return r.sleepMinutes < POOR_SLEEP_MIN || (r.sleepEfficiency !== null && r.sleepEfficiency < POOR_EFFICIENCY)
}

function series(rows: HealthRow[], pick: (r: HealthRow) => number | null): DayValue[] {
  return rows.flatMap((r) => {
    const value = pick(r)
    return value === null ? [] : [{ key: keyOf(r), value }]
  })
}

export type Recovery = ReturnType<typeof computeRecovery>

/**
 * Calcula a prontidão do dia `today`. `rows` = linhas do Apple Health dos
 * últimos ~60 dias (qualquer ordem); `checkIn` = check-in de hoje, se houver.
 */
export function computeRecovery(rows: HealthRow[], checkIn: CheckInRow | null, today: string) {
  const sorted = [...rows].sort((a, b) => keyOf(a).localeCompare(keyOf(b)))
  const todayRow = sorted.find((r) => keyOf(r) === today) ?? null

  /*
   * VFC da noite (só leituras dormindo). Enquanto não há noites suficientes
   * (dados antigos, antes da separação), usa a média do dia inteiro: a
   * comparação é sempre entre valores medidos do mesmo jeito.
   */
  const nightSeries = series(sorted, (r) => r.hrvNightMs)
  const useNight = nightSeries.filter((d) => d.key < today).length >= MIN_BASELINE_DAYS
  const hrvSeries = useNight ? nightSeries : series(sorted, (r) => r.hrvMs)
  const hrv = hrvTrend(hrvSeries, today)
  const rhr = rhrStatus(series(sorted, (r) => r.restingHr), today)
  const sleep = sleepStatus(series(sorted, (r) => r.sleepMinutes), today)

  const { score, confidence } = readinessScore({
    hrv: hrvValue(hrv),
    rhr: rhrValue(rhr),
    sleep: sleepValue(sleep, todayRow?.sleepEfficiency ?? null),
    energy: energyValue(checkIn?.energy),
    soreness: sorenessValue(checkIn?.soreness),
  })

  const hrvToday = hrvSeries.find((d) => d.key === today)?.value ?? null
  const details: string[] = []
  if (hrv.rolling !== null && hrv.normal) {
    details.push(`VFC 7d ${formatNumber(hrv.rolling, 0)} ms (normal ${formatNumber(hrv.normal.low, 0)}–${formatNumber(hrv.normal.high, 0)})`)
  } else if (hrvToday !== null) details.push(`VFC ${formatNumber(hrvToday, 0)} ms`)
  if (rhr.today !== null) {
    details.push(`FC repouso ${formatNumber(rhr.today, 0)} bpm${rhr.delta !== null ? ` (${signed(rhr.delta)})` : ""}`)
  }
  if (sleep.lastNight !== null) {
    const eff = todayRow?.sleepEfficiency ?? null
    details.push(`Sono ${formatSleep(sleep.lastNight)}${eff !== null ? ` · ${Math.floor(eff)}%` : ""}`)
  }
  if (checkIn?.soreness != null) details.push(`Dor muscular ${checkIn.soreness}/10`)

  /* Alertas */
  const alerts: string[] = []
  if (rhr.elevated) {
    alerts.push(`FC de repouso ${formatNumber(rhr.delta!, 0)} bpm acima da sua média: sinal de cansaço, estresse ou doença chegando.`)
  }
  const lastThree = [0, 1, 2].map((i) => sorted.find((r) => keyOf(r) === addDays(today, -i)))
  const poorNightsStreak = lastThree.every((r) => r && r.sleepMinutes !== null && isPoorNight(r))
  if (poorNightsStreak) {
    alerts.push("3 noites ruins seguidas (menos de 6h ou eficiência abaixo de 85%): segure a intensidade.")
  }
  if (hrv.acuteDrop) alerts.push("VFC de hoje bem abaixo do seu normal.")
  else if (hrv.status === "low") alerts.push("VFC dos últimos 7 dias abaixo da sua faixa normal: o corpo pede mais recuperação.")

  /* Última noite registrada (hoje ou a mais recente) */
  const lastNight = [...sorted].reverse().find((r) => r.sleepMinutes !== null) ?? null
  const lastSync = sorted.reduce<Date | null>((m, r) => (!m || r.updatedAt > m ? r.updatedAt : m), null)
  const sleep7 = series(sorted, (r) => r.sleepMinutes).filter((d) => d.key >= addDays(today, -7) && d.key < today)

  return {
    score,
    confidence,
    usesHealth: confidence.used.some((k) => k === "hrv" || k === "rhr" || k === "sleep"),
    details,
    alerts,
    hrv: { ...hrv, source: useNight ? ("night" as const) : ("day" as const) },
    rhr,
    sleep,
    /** 3 noites ruins seguidas (hoje e as 2 anteriores). */
    poorNightsStreak,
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
      sleep7: sleep7.length ? Math.round(sleep7.reduce((a, d) => a + d.value, 0) / sleep7.length) : null,
      sleepTarget: sleep.target,
      hrvNormal: hrv.normal ? Math.round(hrv.normal.mean) : null,
      rhrNormal: rhr.mean !== null ? Math.round(rhr.mean) : null,
    },
    today: { hrv: hrvToday, rhr: rhr.today, rhrDelta: rhr.delta },
    /** Última leitura de cada um, para quando hoje ainda não tem (o Watch nem sempre mede). */
    latest: {
      hrv: latestOf(sorted, (r) => (useNight ? r.hrvNightMs : r.hrvMs)),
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
