import { z } from "zod"

import type { ExerciseTracking } from "@/generated/prisma/client"
import { prisma } from "@/lib/db"
import { visibleExercisesWhere } from "@/lib/exercises/visibility"
import { createExercise, exerciseForLogger, lastSetsFor, logSession, saveTemplate, setSchema, trackingColumns } from "./workouts"

/*
 * Treino personalizado registrado no app do iPhone: o mesmo de
 * /treino?livre=1 no site. O app guarda a biblioteca de exercícios para montar
 * o treino sem internet e envia o treino pronto depois
 * (POST /api/mobile/workouts). Por isso um exercício criado sem internet chega
 * só com o nome e é criado (ou encontrado pelo nome) aqui.
 */

/** Treino enviado mais de 30 dias depois é recusado, como no intervalado. */
const MAX_AGE_DAYS = 30

/** Biblioteca para o app: exercícios visíveis com os valores da última vez. */
export async function listExercisesForApp(userId: string) {
  const exercises = await prisma.exercise.findMany({
    where: visibleExercisesWhere(userId),
    orderBy: { name: "asc" },
    select: { id: true, name: true, aliases: true, tracking: true, countsVolume: true },
  })
  const last = await lastSetsFor(
    userId,
    exercises.map((e) => e.id)
  )
  return exercises.map((e) => {
    const sets = last.get(e.id) ?? []
    const logger = exerciseForLogger(e, null, sets)
    const [first, second] = trackingColumns[e.tracking]
    return {
      id: e.id,
      name: e.name,
      aliases: e.aliases,
      tracking: e.tracking,
      countsVolume: logger.countsVolume,
      last: logger.last,
      /** Séries da última vez, na ordem das colunas (`b` fica nulo quando a 2ª coluna é o lado). */
      lastSets: sets.map((s) => ({
        a: first === "side" ? null : s[first],
        b: second === "side" ? null : s[second],
        side: s.side,
      })),
    }
  })
}

const trackings = ["REPS_LOAD", "REPS_ONLY", "REPS_HEIGHT", "TIME", "DISTANCE"] as const satisfies ExerciseTracking[]

export const customWorkoutSchema = z.object({
  /** Id gerado no iPhone: reenviar o mesmo treino não duplica. */
  id: z.string().trim().min(8).max(64),
  title: z.string().trim().min(1).max(120),
  startedAt: z.iso.datetime().nullable().optional(),
  endedAt: z.iso.datetime(),
  durationMin: z.number().int().min(1).max(600).nullable(),
  rpe: z.number().int().min(1).max(10).nullable(),
  energy: z.number().int().min(1).max(5).nullable().optional(),
  soreness: z.number().int().min(0).max(10).nullable().optional(),
  equipment: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  notes: z.string().trim().max(2000).nullable().optional(),
  /** "Salvar como meu treino": vira modelo em "Qual treino hoje?". */
  saveAsTemplate: z.boolean().default(false),
  exercises: z
    .array(
      z.object({
        /** Id do catálogo; ausente no exercício criado sem internet. */
        exerciseId: z.string().max(64).nullable().optional(),
        name: z.string().trim().min(2).max(200),
        tracking: z.enum(trackings),
        sets: z.array(setSchema).min(1).max(30),
      })
    )
    .min(1)
    .max(30),
})

export type CustomWorkoutInput = z.infer<typeof customWorkoutSchema>

export class CustomWorkoutError extends Error {}

/** Id do exercício no catálogo do atleta; se não existe mais, acha ou cria pelo nome. */
async function resolveExerciseIds(exercises: CustomWorkoutInput["exercises"], userId: string) {
  const sent = exercises.flatMap((e) => (e.exerciseId ? [e.exerciseId] : []))
  const visible = await prisma.exercise.findMany({
    where: { AND: [visibleExercisesWhere(userId), { id: { in: sent } }] },
    select: { id: true },
  })
  const known = new Set(visible.map((e) => e.id))
  const ids: string[] = []
  // Um por vez: dois exercícios novos com o mesmo nome viram um só.
  for (const e of exercises) {
    if (e.exerciseId && known.has(e.exerciseId)) ids.push(e.exerciseId)
    else ids.push((await createExercise({ name: e.name, tracking: e.tracking }, userId)).id)
  }
  return ids
}

async function findByClientId(clientId: string, userId: string) {
  const existing = await prisma.trainingSession.findUnique({ where: { clientId }, select: { id: true, userId: true } })
  if (!existing) return null
  if (existing.userId !== userId) throw new CustomWorkoutError("Id de treino já usado")
  return { id: existing.id, duplicate: true }
}

/** Registra um treino personalizado feito no app. Devolve a mesma sessão se o id já chegou antes. */
export async function logCustomWorkout(input: CustomWorkoutInput, userId: string) {
  const existing = await findByClientId(input.id, userId)
  if (existing) return existing

  const endedAt = new Date(input.endedAt)
  const startedAt = input.startedAt ? new Date(input.startedAt) : null
  if (startedAt && endedAt < startedAt) throw new CustomWorkoutError("O fim do treino é antes do início")
  if (endedAt.getTime() > Date.now() + 10 * 60_000) throw new CustomWorkoutError("Treino com data no futuro")
  if (Date.now() - endedAt.getTime() > MAX_AGE_DAYS * 24 * 3600_000) {
    throw new CustomWorkoutError(`Treino de mais de ${MAX_AGE_DAYS} dias`)
  }

  const ids = await resolveExerciseIds(input.exercises, userId)

  // Antes da sessão: se falhar aqui, o app reenvia tudo e o modelo só é
  // atualizado de novo (mesmo nome = mesmo modelo).
  if (input.saveAsTemplate) {
    await saveTemplate(
      {
        name: input.title.slice(0, 80).trim(),
        exercises: input.exercises.map((e, i) => ({
          exerciseId: ids[i],
          sets: e.sets.length,
          reps: e.sets[0].reps || null,
          seconds: e.tracking === "TIME" ? e.sets[0].durationSec || null : null,
        })),
      },
      userId
    )
  }

  try {
    const session = await logSession(
      {
        // Fora do plano, como no site: não ocupa o lugar do treino planejado.
        plannedSessionId: null,
        kind: "GYM",
        title: input.title,
        date: endedAt.toISOString(),
        startedAt: startedAt?.toISOString() ?? null,
        durationMin: input.durationMin,
        rpe: input.rpe,
        energy: input.energy ?? null,
        soreness: input.soreness ?? null,
        equipment: input.equipment,
        notes: input.notes || null,
        exercises: input.exercises.map((e, i) => ({ exerciseId: ids[i], sets: e.sets })),
      },
      { userId, clientId: input.id }
    )
    return { id: session.id, duplicate: false }
  } catch (error) {
    // Dois envios do mesmo treino ao mesmo tempo: o segundo bate no índice único.
    if ((error as { code?: string }).code === "P2002") {
      const saved = await findByClientId(input.id, userId)
      if (saved) return saved
    }
    throw error
  }
}
