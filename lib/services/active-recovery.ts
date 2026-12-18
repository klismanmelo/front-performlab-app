import { z } from "zod"

import type { Prisma } from "@/generated/prisma/client"
import { prisma } from "@/lib/db"
import { addDays, dateFromKey, dayKey, weekdayShortOf, weekStartKey } from "@/lib/dates"
import {
  daySuggestion,
  goalReasonText,
  isLightWalk,
  isRecoveryWorkout,
  MOBILITY_KINDS,
  MOBILITY_MAX_ENTRIES,
  MOBILITY_MAX_MIN,
  MOBILITY_MIN_MIN,
  readMobilityLog,
  WALK_CAP_MIN,
  weeklyGoal,
  type MobilityEntry,
} from "@/lib/active-recovery"
import { HEAVY_DAY_FACTOR, type DayLevel } from "@/lib/readiness"
import { getCurrentAthleteId } from "./athlete"
import { isLogged, workoutLabel, type WeekSession } from "./week-days"

/*
 * Recuperação ativa da semana (segunda a domingo): o que foi feito, a meta
 * que sobe com o desgaste e a sugestão de hoje. Regras em lib/active-recovery.ts.
 *
 * O que conta, por dia:
 * - sessões de Recuperação registradas no app;
 * - treinos do Watch de yoga, pilates, flexibilidade, desaquecimento, mente e
 *   corpo ou tai chi, e caminhada leve (até 30 min por dia), que não sejam
 *   uma sessão já registrada;
 * - o registro rápido do Painel (`sources.mobilityLog` no dia do Saúde).
 */

type SessionLike = WeekSession
type WorkoutLike = {
  name: string
  sportType: string
  start: Date
  end: Date
  durationSec: number
  avgHr: number | null
  distanceKm: number | null
}
type HealthRow = { date: Date; sources: unknown }

export type ActiveRecoveryInputs = {
  today: string
  health: HealthRow[]
  sessions: SessionLike[]
  workouts: WorkoutLike[]
  maxHr: number
  /** Carga por dia, já sem as sessões de recuperação. */
  loadByDay: Map<string, number>
  /** Média dos dias com treino nos 28 dias antes de hoje (lib/readiness.ts). */
  trainingDayMean: number | null
  heavyYesterday: boolean
  sleepDebt: boolean
  poorNightsStreak: boolean
  acwr: number | null
  acwrCalibrating: boolean
  hoursSinceFootball: number | null
  dayLevel: DayLevel | null
  gameToday: boolean
}

export type RecoveryItem = { label: string; min: number; source: "watch" | "app" | "manual"; entryId?: string }

export function activeRecoveryWeek(i: ActiveRecoveryInputs) {
  const weekStart = weekStartKey(i.today)
  // O dia do Saúde é gravado à meia-noite UTC (dateFromKey): a chave é a data em si.
  const byDay = new Map(i.health.map((r) => [r.date.toISOString().slice(0, 10), r]))
  const completed = i.sessions.filter((s) => s.status === "COMPLETED")

  const days = Array.from({ length: 7 }, (_, d) => {
    const key = addDays(weekStart, d)
    const items: RecoveryItem[] = []
    if (key <= i.today) {
      const sameDay = completed.filter((s) => dayKey(s.date) === key)
      for (const s of sameDay.filter((s) => s.kind === "RECOVERY" && s.durationMin)) {
        items.push({ label: "Recuperação", min: s.durationMin!, source: "app" })
      }
      let walkMin = 0
      for (const w of i.workouts) {
        if (dayKey(w.start) !== key || !isRecoveryWorkout(w, i.maxHr) || isLogged(w, sameDay)) continue
        let min = Math.round(w.durationSec / 60)
        if (isLightWalk(w, i.maxHr)) {
          min = Math.max(0, Math.min(min, WALK_CAP_MIN - walkMin))
          walkMin += min
          if (!min) continue
        }
        items.push({ label: workoutLabel(w), min, source: "watch" })
      }
      for (const e of readMobilityLog(byDay.get(key)?.sources)) {
        items.push({ label: MOBILITY_KINDS[e.kind], min: e.min, source: "manual", entryId: e.id })
      }
    }
    return { key, day: weekdayShortOf(key), min: items.reduce((a, it) => a + it.min, 0), items }
  })

  /* Desgaste da semana até hoje: jogos e dias bem mais pesados que o normal. */
  const footballDays = new Set([
    ...completed.filter((s) => s.kind === "FOOTBALL").map((s) => dayKey(s.date)),
    ...i.workouts.filter((w) => w.sportType === "Soccer").map((w) => dayKey(w.start)),
  ])
  const weekKeys = days.map((d) => d.key).filter((k) => k <= i.today)
  const games = weekKeys.filter((k) => footballDays.has(k)).length
  const heavyDays =
    i.trainingDayMean === null
      ? 0
      : weekKeys.filter((k) => !footballDays.has(k) && (i.loadByDay.get(k) ?? 0) >= HEAVY_DAY_FACTOR * i.trainingDayMean!).length

  const { goal, parts } = weeklyGoal({
    games,
    heavyDays,
    sleepDebt: i.sleepDebt,
    acwr: i.acwr,
    acwrCalibrating: i.acwrCalibrating,
  })
  const doneWeek = days.reduce((a, d) => a + d.min, 0)
  const missing = Math.max(0, goal - doneWeek)
  const today = days.find((d) => d.key === i.today)!

  const suggestion = daySuggestion({
    doneToday: today.min,
    missingWeek: missing,
    gameToday: i.gameToday,
    hoursSinceFootball: i.hoursSinceFootball,
    heavyYesterday: i.heavyYesterday,
    dayLevel: i.dayLevel,
    sleepIssue: i.sleepDebt || i.poorNightsStreak,
  })

  return {
    goal,
    parts,
    reason: goalReasonText(parts, goal),
    doneWeek,
    missing,
    reached: doneWeek >= goal,
    days,
    todayItems: today.items,
    suggestion,
  }
}

export type ActiveRecovery = ReturnType<typeof activeRecoveryWeek>

/* ------------------------------- Registro --------------------------------- */

export const mobilityEntrySchema = z.object({
  id: z.string().trim().min(1).max(64),
  min: z.number().int().min(MOBILITY_MIN_MIN).max(MOBILITY_MAX_MIN),
  kind: z.enum(Object.keys(MOBILITY_KINDS) as [keyof typeof MOBILITY_KINDS, ...(keyof typeof MOBILITY_KINDS)[]]),
})

export class MobilityLimitError extends Error {
  constructor() {
    super(`Limite de ${MOBILITY_MAX_ENTRIES} registros por dia`)
  }
}

/** Registra minutos de recuperação ativa hoje. Repetir o mesmo `id` não duplica. */
export async function addMobilityEntry(input: z.infer<typeof mobilityEntrySchema>, userId?: string) {
  userId ??= await getCurrentAthleteId()
  const at = new Date()
  return changeDayLog(userId, dayKey(at), (log) => {
    if (log.some((e) => e.id === input.id)) return log
    if (log.length >= MOBILITY_MAX_ENTRIES) throw new MobilityLimitError()
    return [...log, { id: input.id, min: input.min, kind: input.kind, at: at.toISOString() }]
  })
}

/** Apaga um registro de hoje (desfazer). Id que não existe não faz nada. */
export async function removeMobilityEntry(id: string, userId?: string) {
  userId ??= await getCurrentAthleteId()
  return changeDayLog(userId, dayKey(), (log) => log.filter((e) => e.id !== id))
}

/** Lê e grava o registro do dia numa transação, com a linha travada (como a água). */
async function changeDayLog(userId: string, key: string, change: (log: MobilityEntry[]) => MobilityEntry[]) {
  const date = dateFromKey(key)
  const where = { userId_date: { userId, date } }
  return prisma.$transaction(async (tx) => {
    await tx.healthDaily.upsert({ where, create: { userId, date }, update: {} })
    await tx.$queryRaw`SELECT 1 FROM "health_daily" WHERE "userId" = ${userId} AND "date" = ${key}::date FOR UPDATE`
    const row = await tx.healthDaily.findUniqueOrThrow({ where, select: { sources: true } })
    const sources = (row.sources ?? {}) as Record<string, unknown>
    const next = change(readMobilityLog(sources))
    await tx.healthDaily.update({
      where,
      data: { sources: { ...sources, mobilityLog: next } as Prisma.InputJsonObject },
    })
    return { date: key, entries: next }
  })
}
