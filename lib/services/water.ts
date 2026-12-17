import { z } from "zod"

import type { HealthDaily, Prisma } from "@/generated/prisma/client"
import { prisma } from "@/lib/db"
import { addDays, dateFromKey, dayKey, startOfDayInstant, weekdayShortOf, weekStartKey } from "@/lib/dates"
import {
  formatLiters,
  readWaterLog,
  waterTotal,
  WATER_MAX_ENTRIES,
  WATER_MAX_ML,
  WATER_MIN_ML,
  type ClientWater,
  type WaterLog,
} from "@/lib/water"
import { gameExtraMl } from "@/lib/game-day"
import { heatLevel, readWeather, type DayWeather } from "@/lib/weather"
import { getCurrentAthleteId } from "./athlete"
import { dailyWeather, getWeatherPlace } from "./weather"
import { latestWeightKg } from "./weight"

export { formatLiters }
export type { ClientWater }

/*
 * Hidratação: água registrada no próprio app (botões de +250/+500 mL) e/ou no
 * Apple Health (app Saúde, WaterMinder...) importada pelo Health Auto Export.
 * Como as duas fontes se juntam sem contar em dobro: ver lib/water.ts.
 *
 * Meta diária: 35 mL por kg de peso (entre 2 e 4,5 L; 3 L sem peso), mais
 * 500 mL em dia de treino e o suor estimado do jogo (mínimo 750 mL), mais o extra do calor
 * (250 a 750 mL) pela previsão do dia na região do atleta ou pelo clima das
 * sessões do dia (lib/weather.ts).
 */

const ML_PER_KG = 35
const DEFAULT_GOAL_ML = 3000
export const TRAINING_EXTRA_ML = 500
export const GAME_EXTRA_ML = 750

/** Meta-base do dia em mL (sem o extra de treino), arredondada a 250 mL. */
export function waterGoalMl(weightKg: number | null | undefined) {
  if (!weightKg) return DEFAULT_GOAL_ML
  const raw = Math.min(4500, Math.max(2000, weightKg * ML_PER_KG))
  return Math.round(raw / 250) * 250
}

type SessionLike = { date: Date; kind: string; status: string; weather?: unknown; durationMin?: number | null }
type WorkoutLike = { start: Date; sportType: string }
type HealthRow = Pick<HealthDaily, "date" | "waterMl" | "sources">

/**
 * Extra da meta num dia: +500 mL com treino, +750 mL com jogo, mais o calor
 * (+250 a +750 mL). O calor é o maior entre a sensação térmica máxima do dia
 * na região do atleta e o clima guardado nas sessões do dia. Hoje conta o que
 * está planejado; dias que já passaram, só o que foi feito.
 */
function dayExtra(
  key: string,
  today: string,
  sessions: SessionLike[],
  workouts: WorkoutLike[],
  weather: Record<string, DayWeather>
) {
  const daySessions = sessions.filter(
    (s) =>
      dayKey(s.date) === key &&
      s.status !== "SKIPPED" &&
      s.kind !== "RECOVERY" &&
      (key === today || s.status === "COMPLETED")
  )
  const dayWorkouts = workouts.filter((w) => dayKey(w.start) === key)
  const gameDay = daySessions.some((s) => s.kind === "FOOTBALL") || dayWorkouts.some((w) => w.sportType === "Soccer")
  const trainingDay = gameDay || daySessions.length > 0 || dayWorkouts.length > 0
  const temps = [
    weather[key]?.maxApparentC,
    ...daySessions.map((s) => readWeather(s.weather)?.apparentC),
  ].filter((t): t is number => typeof t === "number")
  const heat = temps.length ? heatLevel(Math.max(...temps)) : null
  const heatExtra = heat?.extraMl ?? 0
  // Jogo: o suor estimado pela duração (mínimo 750 mL; ver lib/game-day.ts).
  const footballMin = daySessions.filter((s) => s.kind === "FOOTBALL").map((s) => s.durationMin ?? null)
  const gameExtra = footballMin.length ? Math.max(...footballMin.map(gameExtraMl)) : GAME_EXTRA_ML
  const sessionExtra = gameDay ? gameExtra : trainingDay ? TRAINING_EXTRA_ML : 0
  return { gameDay, trainingDay, heat: heatExtra ? heat : null, extra: sessionExtra + heatExtra }
}

/**
 * Água do Painel: hoje (com os registros do app para desfazer), meta, últimos
 * 7 dias e os dias desta semana em que a meta foi batida.
 * `workouts` precisa cobrir pelo menos os últimos 7 dias e esta semana.
 */
export async function getWaterToday(
  userId: string,
  today: string,
  health: HealthRow[],
  sessions: SessionLike[],
  workouts: WorkoutLike[]
) {
  const [weight, place] = await Promise.all([latestWeightKg(userId), getWeatherPlace(userId)])
  const weather = await dailyWeather(place, addDays(today, -6), today)
  const byDay = new Map(health.map((r) => [r.date.toISOString().slice(0, 10), r]))
  const baseGoal = waterGoalMl(weight)
  const goalOf = (key: string) => baseGoal + dayExtra(key, today, sessions, workouts, weather).extra

  const { gameDay, trainingDay, heat, extra } = dayExtra(today, today, sessions, workouts, weather)
  const goal = baseGoal + extra

  const todayRow = byDay.get(today)
  const todayMl = todayRow?.waterMl ?? null
  const log = readWaterLog(todayRow?.sources)
  // Sem registro no app, o que houver no dia veio do Saúde.
  const healthMl = log ? log.healthMl : todayMl
  const entries = log?.entries ?? []

  const last7 = Array.from({ length: 7 }, (_, i) => {
    const key = addDays(today, i - 6)
    const ml = byDay.get(key)?.waterMl ?? null
    return { key, day: weekdayShortOf(key), ml, reached: ml !== null && ml >= goalOf(key) }
  })
  const logged = last7.filter((d) => d.ml !== null)
  const avg7 = logged.length ? Math.round(logged.reduce((a, d) => a + d.ml!, 0) / logged.length) : null
  const daysOnGoal = logged.filter((d) => d.reached).length
  const everLogged = health.some((r) => r.waterMl !== null)

  // Dias desta semana (até hoje) com a meta do dia batida.
  const weekStart = weekStartKey(today)
  const weekReached: Record<string, boolean> = {}
  for (let i = 0; i < 7; i++) {
    const key = addDays(weekStart, i)
    if (key > today) break
    const ml = byDay.get(key)?.waterMl ?? null
    weekReached[key] = ml !== null && ml >= goalOf(key)
  }

  let alert: string | null = null
  if (trainingDay && (todayMl ?? 0) < goal) {
    const missing = goal - (todayMl ?? 0)
    const day = gameDay ? "Dia de jogo" : "Dia de treino"
    alert = `${day}${heat ? ` com ${heat.label.toLowerCase()}` : ""}: meta com +${extra} mL. Faltam ${formatLiters(missing)} L.`
  }

  return {
    date: today,
    everLogged,
    todayMl,
    entries,
    healthMl,
    goal,
    baseGoal,
    trainingDay,
    gameDay,
    /** "Calor alto" quando o clima de uma sessão de hoje aumentou a meta. */
    heat: heat?.label ?? null,
    /** Clima de hoje na região do atleta (null sem local escolhido ou sem dados). */
    weatherToday: weather[today] ?? null,
    /** O atleta já escolheu o local do clima (senão o Painel oferece escolher). */
    hasPlace: place !== null,
    last7,
    avg7,
    daysOnGoal,
    loggedDays: logged.length,
    weekReached,
    alert,
  }
}

/** Água de hoje para o botão rápido (fora do Painel). Sem `userId`, o atleta logado. */
export async function getWaterSummary(userId?: string) {
  userId ??= await getCurrentAthleteId()
  const today = dayKey()
  const from = startOfDayInstant(addDays(today, -6))
  const to = startOfDayInstant(addDays(today, 1))
  const [health, sessions, workouts] = await Promise.all([
    prisma.healthDaily.findMany({
      where: { userId, date: { gte: dateFromKey(addDays(today, -6)), lte: dateFromKey(today) } },
      select: { date: true, waterMl: true, sources: true },
    }),
    prisma.trainingSession.findMany({
      where: { userId, date: { gte: from, lt: to } },
      select: { date: true, kind: true, status: true, weather: true, durationMin: true },
    }),
    prisma.healthWorkout.findMany({
      where: { userId, start: { gte: from, lt: to } },
      select: { start: true, sportType: true },
    }),
  ])
  return toClientWater(await getWaterToday(userId, today, health, sessions, workouts))
}

/** O que o navegador precisa para registrar e mostrar a água de hoje. */
export function toClientWater(w: WaterToday): ClientWater {
  return {
    date: w.date,
    entries: w.entries,
    healthMl: w.healthMl,
    goal: w.goal,
    trainingDay: w.trainingDay,
    gameDay: w.gameDay,
    heat: w.heat,
  }
}

/* ------------------------------- Registro --------------------------------- */

export const waterEntrySchema = z.object({
  id: z.string().trim().min(1).max(64),
  ml: z.number().int().min(WATER_MIN_ML).max(WATER_MAX_ML),
  /**
   * Quando o copo foi tomado (ISO). Só o app do iPhone manda: um registro
   * feito sem internet chega depois e precisa cair no dia em que foi feito.
   * Sem ele, vale a hora do servidor.
   */
  at: z.iso.datetime({ offset: true }).optional(),
})

/** Até quantos dias atrás um registro que ficou sem internet ainda é aceito. */
export const WATER_LATE_DAYS = 7

/**
 * Registra um copo no dia em que foi tomado (hoje, sem `at`). Repetir o mesmo
 * `id` não duplica (reenvio seguro). Sem `userId`, o atleta logado.
 */
export async function addWaterEntry(input: z.infer<typeof waterEntrySchema>, userId?: string) {
  userId ??= await getCurrentAthleteId()
  const at = waterInstant(input.at)
  return changeDayLog(userId, dayKey(at), (log) => {
    if (log.entries.some((e) => e.id === input.id)) return log
    if (log.entries.length >= WATER_MAX_ENTRIES) throw new WaterLimitError()
    return { ...log, entries: [...log.entries, { id: input.id, ml: input.ml, at: at.toISOString() }] }
  })
}

/**
 * Apaga um registro (o "desfazer"). Id que não existe não faz nada. `day`
 * ("YYYY-MM-DD") diz em que dia procurar; sem ele, hoje.
 */
export async function removeWaterEntry(id: string, userId?: string, day?: string) {
  userId ??= await getCurrentAthleteId()
  const today = dayKey()
  const key = day && day <= today && day >= addDays(today, -WATER_LATE_DAYS) ? day : today
  return changeDayLog(userId, key, (log) => ({ ...log, entries: log.entries.filter((e) => e.id !== id) }))
}

export class WaterLimitError extends Error {
  constructor() {
    super(`Limite de ${WATER_MAX_ENTRIES} registros por dia`)
  }
}

/** Registro com data fora do aceito (no futuro ou velho demais). `handle` da rota responde 422. */
export class WaterDateError extends Error {
  constructor() {
    super(`Registro de água com data inválida: no futuro ou de mais de ${WATER_LATE_DAYS} dias atrás`)
  }
}

/** Instante do registro: `at` se veio e é plausível, senão agora. */
function waterInstant(at: string | undefined) {
  const now = new Date()
  if (!at) return now
  const date = new Date(at)
  // Relógio do iPhone um pouco adiantado: vale como agora.
  if (date.getTime() > now.getTime() + 10 * 60_000) throw new WaterDateError()
  if (date > now) return now
  if (dayKey(date) < addDays(dayKey(now), -WATER_LATE_DAYS)) throw new WaterDateError()
  return date
}

/**
 * Lê e grava o registro do dia `key` numa transação, com a linha travada:
 * vários toques seguidos (ou dois aparelhos) não se atropelam.
 */
async function changeDayLog(userId: string, key: string, change: (log: WaterLog) => WaterLog) {
  const date = dateFromKey(key)
  const where = { userId_date: { userId, date } }
  return prisma.$transaction(async (tx) => {
    await tx.healthDaily.upsert({ where, create: { userId, date }, update: {} })
    await tx.$queryRaw`SELECT 1 FROM "health_daily" WHERE "userId" = ${userId} AND "date" = ${key}::date FOR UPDATE`
    const row = await tx.healthDaily.findUniqueOrThrow({ where, select: { waterMl: true, sources: true } })
    const sources = (row.sources ?? {}) as Record<string, unknown>
    // Primeiro registro no app: a água que já havia no dia veio do Saúde.
    const current = readWaterLog(sources) ?? { entries: [], healthMl: row.waterMl }
    const next = change(current)
    const waterMl = waterTotal(next)
    await tx.healthDaily.update({
      where,
      data: { waterMl, sources: { ...sources, waterLog: next } as Prisma.InputJsonObject },
    })
    return { date: key, entries: next.entries, healthMl: next.healthMl, totalMl: waterMl }
  })
}

/**
 * Para a importação do Saúde: num dia com registro no app, guarda o valor do
 * Saúde à parte e devolve o total sem contar duas vezes.
 */
export function mergeHealthWater(sources: unknown, importedMl: number) {
  const log = readWaterLog(sources)
  if (!log) return null
  const next = { ...log, healthMl: importedMl }
  return { waterLog: next, waterMl: waterTotal(next) }
}

export type WaterToday = Awaited<ReturnType<typeof getWaterToday>>
