import { z } from "zod"

import { prisma } from "@/lib/db"
import { addDays, dateFromKey, dayKey } from "@/lib/dates"
import { getCurrentAthleteId } from "./athlete"

const cm = z.number().min(10).max(250).nullish()

export const measurementSchema = z.object({
  date: z.iso.date().optional(),
  weightKg: z.number().min(30).max(250).nullish(),
  armCm: cm,
  chestCm: cm,
  waistCm: cm,
  thighCm: cm,
  calfCm: cm,
  bodyFatPct: z.number().min(2).max(60).nullish(),
  notes: z.string().trim().max(500).nullish(),
})

export type MeasurementInput = z.infer<typeof measurementSchema>

/** Uma medição por dia: salvar de novo no mesmo dia atualiza. */
export async function saveMeasurement(input: MeasurementInput) {
  const userId = await getCurrentAthleteId()
  const key = input.date ?? dayKey()
  const date = dateFromKey(key)
  const { date: _, ...data } = input // eslint-disable-line @typescript-eslint/no-unused-vars

  // Se o peso não veio, usa o peso em jejum do check-in do dia.
  if (data.weightKg == null) {
    const checkIn = await prisma.dailyCheckIn.findUnique({
      where: { userId_date: { userId, date } },
      select: { weightKg: true },
    })
    data.weightKg = checkIn?.weightKg ?? null
  }

  return prisma.bodyMeasurement.upsert({
    where: { userId_date: { userId, date } },
    create: { userId, date, ...data },
    update: data,
  })
}

export async function listMeasurements(limit = 12) {
  const userId = await getCurrentAthleteId()
  return prisma.bodyMeasurement.findMany({
    where: { userId },
    orderBy: { date: "desc" },
    take: limit,
  })
}

/** Texto do card: quando é a próxima medição (a cada 2 semanas). */
export async function nextMeasurementLabel() {
  const [last] = await listMeasurements(1)
  if (!last) return "A cada 2 semanas · registre a primeira hoje"
  const next = addDays(last.date.toISOString().slice(0, 10), 14)
  const [, m, d] = next.split("-")
  return next <= dayKey()
    ? "A cada 2 semanas · hoje é dia de medir"
    : `A cada 2 semanas · próxima em ${d}/${m}`
}
