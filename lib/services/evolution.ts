import { frequencyInfo, missedInfo } from "@/lib/metric-info"
import { prisma } from "@/lib/db"
import { addDays, dayKey, dayMonthLabel, daysBetween, startOfDayInstant, weekStartKey } from "@/lib/dates"
import { formatNumber } from "@/lib/format"
import type { StatCardData } from "@/lib/types"
import { bestOneRepMaxByExercise, sessionsBetween } from "./analytics"
import { getCurrentAthleteId } from "./athlete"
import { healthBetween } from "./recovery"
import { healthActivitiesBetween, mergeActivities } from "./health-workouts"
import { FOOTBALL_TYPES, getActivitiesBetween, withStrava } from "./strava-data"
import { waterGoalMl } from "./water"
import { latestWeightKg } from "./weight"
import { weekDay } from "./week-days"

export const EVOLUTION_WEEKS = 26
const CHART_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)"]

/** Dados da tela Evolução: últimas 26 semanas (a tela recorta o período). */
export async function getEvolution() {
  const userId = await getCurrentAthleteId()
  const today = dayKey()
  const thisWeek = weekStartKey(today)
  const firstWeek = addDays(thisWeek, -7 * (EVOLUTION_WEEKS - 1))

  const [sessions, measurements, healthRows] = await Promise.all([
    sessionsBetween(userId, startOfDayInstant(firstWeek), startOfDayInstant(addDays(thisWeek, 7))),
    prisma.bodyMeasurement.findMany({ where: { userId }, orderBy: { date: "desc" }, take: 6 }),
    healthBetween(userId, addDays(today, -(EVOLUTION_WEEKS * 7 + 6)), today),
  ])
  const completed = sessions.filter((s) => s.status === "COMPLETED")
  const weekIndex = (d: Date) => Math.floor((Date.parse(dayKey(d)) - Date.parse(firstWeek)) / (7 * 86400000))

  /* Força: 1RM estimado por semana dos 3 exercícios mais treinados */
  const setCount = new Map<string, { name: string; sets: number }>()
  const weekly = new Map<string, (number | null)[]>()
  for (const s of completed) {
    const w = weekIndex(s.date)
    for (const [id, best] of bestOneRepMaxByExercise(s)) {
      const item = s.exercises.find((e) => e.exercise.id === id)!
      const count = setCount.get(id) ?? { name: best.name, sets: 0 }
      count.sets += item.sets.length
      setCount.set(id, count)
      const series = weekly.get(id) ?? Array(EVOLUTION_WEEKS).fill(null)
      series[w] = Math.max(series[w] ?? 0, Math.round(best.e1rm * 10) / 10)
      weekly.set(id, series)
    }
  }
  const lifts = [...setCount.entries()]
    .sort((a, b) => b[1].sets - a[1].sets)
    .slice(0, 3)
    .map(([id, v], i) => ({ key: `ex${i}`, id, label: v.name, color: CHART_COLORS[i] }))

  const strengthSeries = Array.from({ length: EVOLUTION_WEEKS }, (_, i) => {
    const row: Record<string, string | number | null> = { week: dayMonthLabel(addDays(firstWeek, i * 7)) }
    for (const lift of lifts) row[lift.key] = weekly.get(lift.id)![i]
    return row
  })

  /* Recordes pessoais (no período) */
  const records = new Map<string, { label: string; score: number; value: string }>()
  for (const s of completed) {
    for (const item of s.exercises) {
      const { name, tracking } = item.exercise
      for (const set of item.sets) {
        let score = 0
        let value = ""
        if (tracking === "REPS_LOAD" && set.reps && set.loadKg) {
          score = set.loadKg * (1 + set.reps / 30)
          value = `${formatNumber(set.loadKg)} kg × ${set.reps}`
        } else if (tracking === "REPS_ONLY" && set.reps) {
          score = set.reps + (set.loadKg ?? 0) * 100
          value = set.loadKg ? `+${formatNumber(set.loadKg)} kg × ${set.reps}` : `${set.reps} reps`
        } else if (tracking === "REPS_HEIGHT" && set.heightCm) {
          score = set.heightCm
          value = `${formatNumber(set.heightCm)} cm`
        } else if (tracking === "TIME" && set.durationSec) {
          score = set.durationSec
          value = `${set.durationSec} s`
        } else if (tracking === "DISTANCE" && set.distanceM) {
          score = set.distanceM
          value = `${formatNumber(set.distanceM)} m`
        }
        const current = records.get(item.exercise.id)
        if (score && (!current || score > current.score)) records.set(item.exercise.id, { label: name, score, value })
      }
    }
  }
  const personalRecords = [...records.values()]
    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"))
    .slice(0, 6)
    .map(({ label, value }) => ({ label, value }))

  /* Medidas */
  const bodyMeasurements = measurements.map((m) => ({
    date: dayMonthLabel(m.date.toISOString().slice(0, 10)),
    weight: m.weightKg === null ? "—" : formatNumber(m.weightKg),
    arm: m.armCm === null ? "—" : formatNumber(m.armCm),
    chest: m.chestCm === null ? "—" : formatNumber(m.chestCm),
    waist: m.waistCm === null ? "—" : formatNumber(m.waistCm),
  }))

  const measurementTrend = trendText(measurements)

  /*
   * Frequência e treinos perdidos (12 semanas), contados dia a dia como no
   * "Esta semana" do Painel: treino do Watch ou treino personalizado no lugar
   * do planejado conta como feito, não como perdido.
   */
  const twelveWeeksAgo = addDays(thisWeek, -7 * 11)
  const last12 = sessions.filter((s) => dayKey(s.date) >= twelveWeeksAgo)
  const workouts12 = await prisma.healthWorkout.findMany({
    where: { userId, start: { gte: startOfDayInstant(twelveWeeksAgo), lt: startOfDayInstant(addDays(today, 1)) } },
    orderBy: { start: "asc" },
    select: { name: true, sportType: true, start: true, end: true, distanceKm: true },
  })
  const days12 = Array.from({ length: daysBetween(twelveWeeksAgo, today) + 1 }, (_, i) => {
    const key = addDays(twelveWeeksAgo, i)
    return weekDay(
      key,
      today,
      last12.filter((s) => dayKey(s.date) === key),
      workouts12.filter((w) => dayKey(w.start) === key)
    )
  })
  const done12 = days12.reduce((a, d) => a + d.doneCount, 0)
  // Conta só as semanas desde o primeiro registro (no máximo 12).
  const firstKey = [last12[0] && dayKey(last12[0].date), workouts12[0] && dayKey(workouts12[0].start)]
    .filter((k): k is string => !!k)
    .sort()[0] ?? today
  const since = firstKey > twelveWeeksAgo ? weekStartKey(firstKey) : twelveWeeksAgo
  const weeksElapsed = Math.max(1, Math.round((Date.parse(thisWeek) - Date.parse(since)) / (7 * 86400000)) + 1)
  const missed =
    days12.reduce((a, d) => a + d.missedCount, 0) + last12.filter((s) => s.status === "SKIPPED").length

  const frequencyKpis: StatCardData[] = [
    {
      label: "Frequência média",
      value: formatNumber(done12 / weeksElapsed, 1),
      unit: "/ sem",
      hint: weeksElapsed < 12 ? `Em ${weeksElapsed} ${weeksElapsed === 1 ? "semana" : "semanas"} de registro` : "Últimas 12 semanas",
      info: frequencyInfo(done12 / weeksElapsed, weeksElapsed),
    },
    { label: "Treinos perdidos", value: String(missed), hint: "nas últimas 12 semanas", info: missedInfo(missed) },
  ]

  const health = healthSeries(healthRows, today, waterGoalMl(await latestWeightKg(userId)))

  return { lifts, strengthSeries, personalRecords, bodyMeasurements, measurementTrend, frequencyKpis, health }
}

/**
 * Série diária do Apple Health (sono por estágio, VFC e FC de repouso com
 * média móvel de 7 dias) para as últimas 26 semanas; dias sem dado ficam null.
 */
function healthSeries(rows: Awaited<ReturnType<typeof healthBetween>>, today: string, waterGoal: number) {
  const byDay = new Map(rows.map((r) => [r.date.toISOString().slice(0, 10), r]))
  const days = EVOLUTION_WEEKS * 7
  const rolling = (key: string, pick: (r: (typeof rows)[number]) => number | null) => {
    const values: number[] = []
    for (let i = 0; i < 7; i++) {
      const r = byDay.get(addDays(key, -i))
      const v = r ? pick(r) : null
      if (v !== null) values.push(v)
    }
    return values.length >= 3 ? Math.round((values.reduce((a, v) => a + v, 0) / values.length) * 10) / 10 : null
  }
  const hours = (m: number | null) => (m === null ? null : Math.round((m / 60) * 100) / 100)
  const series = Array.from({ length: days }, (_, i) => {
    const key = addDays(today, i - days + 1)
    const r = byDay.get(key)
    const staged = r ? (r.deepMinutes ?? 0) + (r.coreMinutes ?? 0) + (r.remMinutes ?? 0) : 0
    return {
      key,
      day: dayMonthLabel(key),
      sleep: hours(r?.sleepMinutes ?? null),
      deep: hours(r?.deepMinutes ?? null),
      core: hours(r?.coreMinutes ?? null),
      rem: hours(r?.remMinutes ?? null),
      // Sono sem estágio (ex.: AutoSleep sem o Watch) entra como uma barra só.
      other: r?.sleepMinutes != null ? hours(r.sleepMinutes - staged >= 5 ? r.sleepMinutes - staged : 0) : null,
      efficiency: r?.sleepEfficiency ?? null,
      sleep7: hours(rolling(key, (x) => x.sleepMinutes)),
      hrv: r?.hrvMs ?? null,
      hrv7: rolling(key, (x) => x.hrvMs),
      rhr: r?.restingHr ?? null,
      rhr7: rolling(key, (x) => x.restingHr),
      water: r?.waterMl != null ? Math.round(r.waterMl / 10) / 100 : null,
    }
  })
  return { hasData: rows.length > 0, series, waterGoalL: waterGoal / 1000 }
}

export type HealthPoint = Evolution["health"]["series"][number]

export type Evolution = Awaited<ReturnType<typeof getEvolution>>

function trendText(
  rows: { armCm: number | null; chestCm: number | null; waistCm: number | null }[]
) {
  if (rows.length < 2) return "Registre medidas a cada 2 semanas para ver a tendência."
  const latest = rows[0]
  const oldest = rows.at(-1)!
  const describe = (label: string, a: number | null, b: number | null) => {
    if (a === null || b === null) return null
    const diff = a - b
    if (Math.abs(diff) < 0.25) return `${label} estável`
    return `${label} ${diff > 0 ? "subindo" : "caindo"} (${diff > 0 ? "+" : "−"}${formatNumber(Math.abs(diff))} cm)`
  }
  const parts = [
    describe("braço", latest.armCm, oldest.armCm),
    describe("peitoral", latest.chestCm, oldest.chestCm),
    describe("cintura", latest.waistCm, oldest.waistCm),
  ].filter(Boolean)
  if (!parts.length) return "Registre braço, peitoral e cintura para ver a tendência."
  return `Tendência: ${parts.join(", ")}.`
}

/* ------------------------------ Dados do Strava ----------------------------- */

/**
 * Futebol por jogo (atividades "Soccer" das últimas 26 semanas): distância,
 * sprints, FC e velocidade. Vem do Strava (cache de 7 dias) e dos jogos
 * gravados no Apple Watch que não estão no Strava.
 */
export async function getStravaEvolution() {
  const userId = await getCurrentAthleteId()
  const thisWeek = weekStartKey(dayKey())
  const firstWeek = addDays(thisWeek, -7 * (EVOLUTION_WEEKS - 1))
  const isFootball = (t: string) => FOOTBALL_TYPES.includes(t)
  const [health, result] = await Promise.all([
    healthActivitiesBetween(userId, startOfDayInstant(firstWeek), new Date(), isFootball),
    withStrava(() => getActivitiesBetween(startOfDayInstant(firstWeek), new Date(), isFootball)),
  ])
  if (result.status !== "ok" && !health.length) return result
  const games = mergeActivities(result.status === "ok" ? result.data : [], health)
  return {
    status: "ok" as const,
    data: games.map((g) => {
      const key = dayKey(new Date(g.start))
      return {
        id: g.id,
        key,
        game: dayMonthLabel(key),
        name: g.name,
        distancia: g.distanceKm,
        sprints: g.sprints,
        arrancadas: g.accelerations,
        sprintKmh: g.sprintKmh,
        gpsOk: g.gpsOk,
        avgHr: g.avgHr,
        maxSpeedKmh: g.maxSpeedKmh,
        relativeEffort: g.relativeEffort,
        minutes: g.movingMin,
      }
    }),
  }
}

export type StravaEvolution = Awaited<ReturnType<typeof getStravaEvolution>>
export type FootballGame = Extract<StravaEvolution, { status: "ok" }>["data"][number]
