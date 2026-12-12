import { z } from "zod"

import { prisma } from "@/lib/db"
import { dateFromKey, dayKey } from "@/lib/dates"
import { getCurrentAthleteId } from "./athlete"

export const checkInSchema = z.object({
  date: z.iso.date().optional(),
  weightKg: z.number().min(30).max(250).nullish(),
  sleepMinutes: z.number().int().min(0).max(24 * 60).nullish(),
  sleepQuality: z.number().int().min(1).max(5).nullish(),
  soreness: z.number().int().min(0).max(10).nullish(),
  energy: z.number().int().min(1).max(5).nullish(),
  proteinGrams: z.number().int().min(0).max(600).nullish(),
  hrvMs: z.number().int().min(5).max(300).nullish(),
  restingHr: z.number().int().min(25).max(150).nullish(),
  notes: z.string().trim().max(500).nullish(),
})

export type CheckInInput = z.infer<typeof checkInSchema>

/** Cria ou atualiza o check-in do dia (um por dia). */
export async function saveCheckIn(input: CheckInInput) {
  const userId = await getCurrentAthleteId()
  const date = dateFromKey(input.date ?? dayKey())
  const { date: _, ...data } = input // eslint-disable-line @typescript-eslint/no-unused-vars
  return prisma.dailyCheckIn.upsert({
    where: { userId_date: { userId, date } },
    create: { userId, date, ...data },
    update: data,
  })
}

export async function getCheckIn(key: string = dayKey()) {
  const userId = await getCurrentAthleteId()
  return prisma.dailyCheckIn.findUnique({
    where: { userId_date: { userId, date: dateFromKey(key) } },
  })
}

export async function listCheckIns(limit = 30) {
  const userId = await getCurrentAthleteId()
  return prisma.dailyCheckIn.findMany({
    where: { userId },
    orderBy: { date: "desc" },
    take: limit,
  })
}

/**
 * Prontidão de 0 a 100 a partir do check-in: sono (horas e qualidade),
 * disposição e dor muscular. É uma estimativa simples, sem HRV do Watch.
 */
export function readinessScore(checkIn: {
  sleepMinutes: number | null
  sleepQuality: number | null
  soreness: number | null
  energy: number | null
}) {
  const parts: { value: number; weight: number }[] = []
  if (checkIn.sleepMinutes !== null)
    parts.push({ value: Math.min(checkIn.sleepMinutes / 480, 1), weight: 0.3 })
  if (checkIn.sleepQuality !== null)
    parts.push({ value: (checkIn.sleepQuality - 1) / 4, weight: 0.2 })
  if (checkIn.energy !== null) parts.push({ value: (checkIn.energy - 1) / 4, weight: 0.25 })
  if (checkIn.soreness !== null) parts.push({ value: 1 - checkIn.soreness / 10, weight: 0.25 })
  if (!parts.length) return null
  const total = parts.reduce((sum, p) => sum + p.weight, 0)
  return Math.round((parts.reduce((sum, p) => sum + p.value * p.weight, 0) / total) * 100)
}

export function readinessHeadline(score: number) {
  if (score >= 75) return "Pronto para treinar pesado"
  if (score >= 55) return "Bom para treinar, sem exagero"
  if (score >= 40) return "Prefira um treino leve"
  return "Dia de recuperação"
}
