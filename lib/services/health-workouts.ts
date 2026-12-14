import "server-only"

import { prisma } from "@/lib/db"
import type { ActivityStats } from "./strava-data"

/*
 * Treinos do Apple Health (Apple Watch) no mesmo formato das atividades do
 * Strava, para entrarem nas mesmas contas do Painel e da Evolução.
 *
 * O mesmo treino costuma chegar pelos dois caminhos (o Watch grava no Saúde e
 * o Strava importa de lá). Quando um treino do Saúde cruza o horário de uma
 * atividade do Strava, fica só a do Strava, que tem esforço relativo e sprints.
 */

/** Fração do treino mais curto que precisa coincidir para os dois serem o mesmo. */
const SAME_ACTIVITY_OVERLAP = 0.5

/** Treinos do Apple Health que começaram no intervalo, como ActivityStats. */
export async function healthActivitiesBetween(
  userId: string,
  after: Date,
  before: Date,
  filter?: (sportType: string) => boolean
): Promise<ActivityStats[]> {
  const rows = await prisma.healthWorkout.findMany({
    where: { userId, start: { gte: after, lte: before } },
    orderBy: { start: "asc" },
    select: {
      id: true,
      name: true,
      sportType: true,
      start: true,
      durationSec: true,
      distanceKm: true,
      avgHr: true,
      maxHr: true,
      activeKcal: true,
    },
  })
  return rows
    .filter((w) => !filter || filter(w.sportType))
    .map((w) => {
      const minutes = Math.round(w.durationSec / 60)
      return {
        id: `health:${w.id}`,
        name: w.name,
        sportType: w.sportType,
        start: w.start.toISOString(),
        movingMin: minutes,
        elapsedMin: minutes,
        distanceKm: w.distanceKm,
        avgHr: w.avgHr === null ? null : Math.round(w.avgHr),
        maxHr: w.maxHr === null ? null : Math.round(w.maxHr),
        relativeEffort: null,
        avgSpeedKmh: w.distanceKm && w.durationSec ? Math.round((w.distanceKm / (w.durationSec / 3600)) * 10) / 10 : null,
        maxSpeedKmh: null,
        sprints: null,
        sprintKmh: null,
        accelerations: null,
        gpsOk: null,
        calories: w.activeKcal === null ? null : Math.round(w.activeKcal),
      }
    })
}

const span = (a: ActivityStats) => {
  const start = Date.parse(a.start)
  return [start, start + Math.max(a.elapsedMin, a.movingMin, 1) * 60_000] as const
}

/** True quando as duas atividades são o mesmo treino (horários se cruzam o bastante). */
export function isSameActivity(a: ActivityStats, b: ActivityStats) {
  const [a0, a1] = span(a)
  const [b0, b1] = span(b)
  const overlap = Math.min(a1, b1) - Math.max(a0, b0)
  if (overlap <= 0) return false
  return overlap / Math.min(a1 - a0, b1 - b0) >= SAME_ACTIVITY_OVERLAP
}

/** Atividades do Strava mais os treinos do Saúde que não estão no Strava, em ordem de início. */
export function mergeActivities(strava: ActivityStats[], health: ActivityStats[]) {
  const extra = health.filter((h) => !strava.some((s) => isSameActivity(s, h)))
  return [...strava, ...extra].sort((a, b) => a.start.localeCompare(b.start))
}
