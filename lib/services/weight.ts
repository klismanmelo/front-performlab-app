import { prisma } from "@/lib/db"
import { dateFromKey } from "@/lib/dates"

/*
 * Peso corporal: junta o peso em jejum do check-in e o peso do Apple Health
 * (balança ou app Saúde). Vale o registro mais recente; no mesmo dia, o
 * check-in ganha, porque é o peso em jejum digitado pelo atleta.
 */

export type WeightEntry = { key: string; weightKg: number; source: "check-in" | "apple-health" }

/** Pesos por dia, do mais recente para o mais antigo (um por dia). */
export async function weightHistory(userId: string, take = 60): Promise<WeightEntry[]> {
  const [checkIns, health] = await Promise.all([
    prisma.dailyCheckIn.findMany({
      where: { userId, weightKg: { not: null } },
      orderBy: { date: "desc" },
      take,
      select: { date: true, weightKg: true },
    }),
    prisma.healthDaily.findMany({
      where: { userId, weightKg: { not: null } },
      orderBy: { date: "desc" },
      take,
      select: { date: true, weightKg: true },
    }),
  ])
  const byDay = new Map<string, WeightEntry>()
  for (const r of health) {
    const key = r.date.toISOString().slice(0, 10)
    byDay.set(key, { key, weightKg: r.weightKg!, source: "apple-health" })
  }
  for (const r of checkIns) {
    const key = r.date.toISOString().slice(0, 10)
    byDay.set(key, { key, weightKg: r.weightKg!, source: "check-in" })
  }
  return [...byDay.values()].sort((a, b) => b.key.localeCompare(a.key)).slice(0, take)
}

/** Peso mais recente (check-in ou Apple Health), ou null. */
export async function latestWeightKg(userId: string) {
  const [latest] = await weightHistory(userId, 1)
  return latest?.weightKg ?? null
}

/** Peso de um dia específico: check-in do dia ou, sem ele, o do Apple Health. */
export async function weightOnDay(userId: string, key: string) {
  const date = dateFromKey(key)
  const [checkIn, health] = await Promise.all([
    prisma.dailyCheckIn.findUnique({ where: { userId_date: { userId, date } }, select: { weightKg: true } }),
    prisma.healthDaily.findUnique({ where: { userId_date: { userId, date } }, select: { weightKg: true } }),
  ])
  return checkIn?.weightKg ?? health?.weightKg ?? null
}
