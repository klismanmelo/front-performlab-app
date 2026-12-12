import type { HealthDaily } from "@/generated/prisma/client"
import { prisma } from "@/lib/db"
import { addDays, dayKey, startOfDayInstant, weekdayShortOf } from "@/lib/dates"

/*
 * Hidratação: água registrada no Apple Health (app Saúde, WaterMinder, Drink
 * Water...) e importada pelo Health Auto Export.
 *
 * Meta diária: 35 mL por kg de peso (entre 2 e 4,5 L; 3 L sem peso), mais
 * 500 mL em dia de treino e 750 mL em dia de jogo.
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

type SessionLike = { date: Date; kind: string; status: string }
type HealthRow = Pick<HealthDaily, "date" | "waterMl" | "weightKg">

/** Card de água do Painel: hoje, meta, últimos 7 dias e o aviso de dia de treino/jogo. */
export async function getWaterToday(userId: string, today: string, health: HealthRow[], sessions: SessionLike[]) {
  const [checkInWeight, workoutsToday] = await Promise.all([
    prisma.dailyCheckIn.findFirst({
      where: { userId, weightKg: { not: null } },
      orderBy: { date: "desc" },
      select: { weightKg: true },
    }),
    prisma.healthWorkout.findMany({
      where: { userId, start: { gte: startOfDayInstant(today), lt: startOfDayInstant(addDays(today, 1)) } },
      select: { sportType: true },
    }),
  ])
  const byDay = new Map(health.map((r) => [r.date.toISOString().slice(0, 10), r]))
  const healthWeight = [...health].reverse().find((r) => r.weightKg !== null)?.weightKg ?? null
  const baseGoal = waterGoalMl(checkInWeight?.weightKg ?? healthWeight)

  const todaySessions = sessions.filter((s) => dayKey(s.date) === today && s.status !== "SKIPPED" && s.kind !== "RECOVERY")
  const gameDay =
    todaySessions.some((s) => s.kind === "FOOTBALL") || workoutsToday.some((w) => w.sportType === "Soccer")
  const trainingDay = gameDay || todaySessions.length > 0 || workoutsToday.length > 0
  const extra = gameDay ? GAME_EXTRA_ML : trainingDay ? TRAINING_EXTRA_ML : 0
  const goal = baseGoal + extra

  const todayMl = byDay.get(today)?.waterMl ?? null
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const key = addDays(today, i - 6)
    return { key, day: weekdayShortOf(key), ml: byDay.get(key)?.waterMl ?? null }
  })
  const logged = last7.filter((d) => d.ml !== null)
  const avg7 = logged.length ? Math.round(logged.reduce((a, d) => a + d.ml!, 0) / logged.length) : null
  const daysOnGoal = logged.filter((d) => d.ml! >= baseGoal).length
  const everLogged = health.some((r) => r.waterMl !== null)

  let alert: string | null = null
  if (trainingDay && (todayMl ?? 0) < goal) {
    const missing = goal - (todayMl ?? 0)
    alert = `${gameDay ? "Dia de jogo" : "Dia de treino"}: meta com +${extra} mL. Faltam ${formatLiters(missing)} L.`
  }

  return {
    everLogged,
    todayMl,
    goal,
    baseGoal,
    trainingDay,
    gameDay,
    last7,
    avg7,
    daysOnGoal,
    loggedDays: logged.length,
    alert,
  }
}

export type WaterToday = Awaited<ReturnType<typeof getWaterToday>>

export function formatLiters(ml: number) {
  return (Math.round(ml / 100) / 10).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}
