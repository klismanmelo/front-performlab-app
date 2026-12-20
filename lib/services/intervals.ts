import { z } from "zod"

import { prisma } from "@/lib/db"
import { addDays, dayKey, shortDateLabel, startOfDayInstant } from "@/lib/dates"
import { ensureDefaultCatalog } from "@/lib/exercises/defaults"
import {
  findIntervalProtocol,
  intervalNote,
  INTERVAL_PROTOCOLS,
  intervalSummary,
  type IntervalProtocol,
} from "@/lib/intervals"
import { getCurrentAthleteId } from "./athlete"
import { logSession } from "./workouts"

/*
 * Treino intervalado com timer (lib/intervals.ts), registrado pelo site
 * (/treino?intervalado=…) ou pelo app do iPhone, que guarda o treino sem
 * internet e envia depois (POST /api/mobile/intervals).
 *
 * Vira uma sessão comum (tipo CARDIO): cada tiro é uma série em segundos do
 * exercício do protocolo, e a carga é duração × RPE como qualquer sessão.
 * Como a sessão tem início e fim de verdade (o timer), o treino do Apple Watch
 * do mesmo horário se liga a ela sozinho (lib/watch-match.ts) e não conta duas
 * vezes.
 */

/** Planejado do dia que o intervalado cumpre ("Campo · técnica + intervalado", "Resistência…"). */
const PLANNED_TITLE = /intervalad|resist[eê]ncia|vai e volta/i

/** Treino enviado mais de 30 dias depois é recusado (fila esquecida no iPhone). */
const MAX_AGE_DAYS = 30

export const intervalLogSchema = z.object({
  /** Id gerado no aparelho: reenviar o mesmo treino não duplica. */
  id: z.string().trim().min(8).max(64).optional(),
  protocol: z.string().trim().min(1).max(60),
  startedAt: z.iso.datetime(),
  endedAt: z.iso.datetime(),
  /** Segundos corridos em cada tiro, na ordem (o tiro interrompido entra com o que deu). */
  work: z
    .array(
      z.object({
        round: z.number().int().min(1).max(50),
        block: z.number().int().min(0).max(20),
        workSec: z.number().int().min(1).max(3600),
      })
    )
    .min(1)
    .max(30),
  rounds: z.number().int().min(0).max(50),
  rpe: z.number().int().min(1).max(10).nullable().optional(),
  energy: z.number().int().min(1).max(5).nullable().optional(),
  soreness: z.number().int().min(0).max(10).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
})

export type IntervalLogInput = z.infer<typeof intervalLogSchema>

export class IntervalLogError extends Error {}

/** Exercício do catálogo do protocolo. Bases antigas ainda não têm: completa o catálogo. */
async function protocolExerciseId(p: IntervalProtocol) {
  const find = () =>
    prisma.exercise.findFirst({ where: { userId: null, slug: p.exerciseSlug }, select: { id: true } })
  let exercise = await find()
  if (!exercise) {
    await ensureDefaultCatalog(prisma)
    exercise = await find()
  }
  if (!exercise) throw new Error(`Exercício ${p.exerciseSlug} não está no catálogo`)
  return exercise.id
}

/** Registra um treino intervalado feito. Devolve a sessão (a mesma, se o id já chegou antes). */
export async function logIntervalSession(input: IntervalLogInput, userId: string) {
  const p = findIntervalProtocol(input.protocol)
  if (!p) throw new IntervalLogError("Treino intervalado desconhecido. Atualize o app.")

  if (input.id) {
    const existing = await prisma.trainingSession.findUnique({
      where: { clientId: input.id },
      select: { id: true, userId: true },
    })
    if (existing) {
      if (existing.userId !== userId) throw new IntervalLogError("Id de treino já usado")
      return { id: existing.id, duplicate: true }
    }
  }

  const startedAt = new Date(input.startedAt)
  const endedAt = new Date(input.endedAt)
  if (endedAt <= startedAt) throw new IntervalLogError("O fim do treino é antes do início")
  if (endedAt.getTime() > Date.now() + 10 * 60_000) throw new IntervalLogError("Treino com data no futuro")
  if (Date.now() - endedAt.getTime() > MAX_AGE_DAYS * 24 * 3600_000) {
    throw new IntervalLogError(`Treino de mais de ${MAX_AGE_DAYS} dias`)
  }

  // Planejado do mesmo dia que este treino cumpre.
  const day = dayKey(endedAt)
  const planned = await prisma.trainingSession.findMany({
    where: {
      userId,
      status: "PLANNED",
      date: { gte: startOfDayInstant(day), lt: startOfDayInstant(addDays(day, 1)) },
    },
    select: { id: true, title: true },
  })
  const fulfils = planned.find((s) => PLANNED_TITLE.test(s.title))

  const auto = intervalNote(p, input.rounds)
  const notes = input.notes ? `${auto}\n${input.notes}` : auto
  const durationMin = Math.min(600, Math.max(1, Math.round((endedAt.getTime() - startedAt.getTime()) / 60_000)))

  try {
    const session = await logSession(
      {
        plannedSessionId: fulfils?.id ?? null,
        kind: "CARDIO",
        title: p.name,
        date: endedAt.toISOString(),
        startedAt: startedAt.toISOString(),
        durationMin,
        rpe: input.rpe ?? null,
        energy: input.energy ?? null,
        soreness: input.soreness ?? null,
        equipment: [],
        notes,
        exercises: [
          {
            exerciseId: await protocolExerciseId(p),
            notes: null,
            sets: input.work.map((w) => ({ durationSec: w.workSec })),
          },
        ],
      },
      { userId, clientId: input.id ?? null }
    )
    return { id: session.id, duplicate: false }
  } catch (error) {
    // Dois envios do mesmo treino ao mesmo tempo: o segundo bate no índice único.
    if (input.id && (error as { code?: string }).code === "P2002") {
      const existing = await prisma.trainingSession.findUnique({ where: { clientId: input.id }, select: { id: true } })
      if (existing) return { id: existing.id, duplicate: true }
    }
    throw error
  }
}

export type IntervalForLogger = {
  protocol: IntervalProtocol
  dateLabel: string
  /** Título do planejado de hoje que este treino cumpre (ou null). */
  planned: string | null
}

/** Dados da tela do timer no site. */
export async function getIntervalForLogger(slug: string): Promise<IntervalForLogger | null> {
  const protocol = findIntervalProtocol(slug)
  if (!protocol) return null
  const userId = await getCurrentAthleteId()
  const today = dayKey()
  const planned = await prisma.trainingSession.findMany({
    where: {
      userId,
      status: "PLANNED",
      date: { gte: startOfDayInstant(today), lt: startOfDayInstant(addDays(today, 1)) },
    },
    select: { title: true },
  })
  return {
    protocol,
    dateLabel: `${shortDateLabel(today)} · Intervalado`,
    planned: planned.find((s) => PLANNED_TITLE.test(s.title))?.title ?? null,
  }
}

/** Protocolos para a tela "Qual treino hoje?", marcando o que está planejado hoje. */
export async function listIntervalProtocols() {
  const userId = await getCurrentAthleteId()
  const today = dayKey()
  const planned = await prisma.trainingSession.count({
    where: {
      userId,
      status: "PLANNED",
      date: { gte: startOfDayInstant(today), lt: startOfDayInstant(addDays(today, 1)) },
      OR: [
        { title: { contains: "intervalad", mode: "insensitive" } },
        { title: { contains: "resist", mode: "insensitive" } },
        { title: { contains: "vai e volta", mode: "insensitive" } },
      ],
    },
  })
  return INTERVAL_PROTOCOLS.map((p) => ({
    slug: p.slug,
    name: p.name,
    summary: intervalSummary(p),
    plannedToday: planned > 0,
  }))
}
