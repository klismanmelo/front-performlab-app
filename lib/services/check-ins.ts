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

/** Frase da prontidão (o cálculo está em recovery.ts). */
export function readinessHeadline(score: number) {
  if (score >= 75) return "Pronto para treinar pesado"
  if (score >= 55) return "Bom para treinar, sem exagero"
  if (score >= 40) return "Prefira um treino leve"
  return "Dia de recuperação"
}
