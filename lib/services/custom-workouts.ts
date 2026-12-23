import { z } from "zod"

import type { ExerciseTracking } from "@/generated/prisma/client"
import { prisma } from "@/lib/db"
import { addDays, dayKey, startOfDayInstant } from "@/lib/dates"
import { visibleExercisesWhere } from "@/lib/exercises/visibility"
import {
  createExercise,
  exerciseForLogger,
  lastSetsFor,
  logSession,
  saveTemplate,
  setSchema,
  targetLabel,
  trackingColumns,
  type SetValues,
} from "./workouts"

/*
 * Treino personalizado registrado no app do iPhone: o mesmo de
 * /treino?livre=1 no site. O app guarda a biblioteca de exercícios para montar
 * o treino sem internet e envia o treino pronto depois
 * (POST /api/mobile/workouts). Por isso um exercício criado sem internet chega
 * só com o nome e é criado (ou encontrado pelo nome) aqui.
 */

/** Treino enviado mais de 30 dias depois é recusado, como no intervalado. */
const MAX_AGE_DAYS = 30

/** Treinos feitos há mais tempo que isso não entram na lista de repetir. */
const REPEAT_DAYS = 90
const REPEAT_LIMIT = 10

/** Séries na ordem das colunas (`b` fica nulo quando a 2ª coluna é o lado). */
function appSets(tracking: ExerciseTracking, sets: SetValues[]) {
  const [first, second] = trackingColumns[tracking]
  return sets.map((s) => ({
    a: first === "side" ? null : s[first],
    b: second === "side" ? null : s[second],
    side: s.side,
  }))
}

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
    return {
      id: e.id,
      name: e.name,
      aliases: e.aliases,
      tracking: e.tracking,
      countsVolume: logger.countsVolume,
      last: logger.last,
      /** Séries da última vez; vazio na primeira. */
      lastSets: appSets(e.tracking, sets),
    }
  })
}

/**
 * Treinos prontos para fazer no app: os modelos do atleta ("Qual treino
 * hoje?" no site) e os treinos de academia feitos sem modelo nos últimos
 * meses, para repetir mesmo os que não foram salvos como modelo.
 */
export async function listSavedWorkoutsForApp(userId: string) {
  const [templates, sessions] = await Promise.all([
    prisma.workoutTemplate.findMany({
      where: { userId, exercises: { some: {} } },
      orderBy: { name: "asc" },
      include: { exercises: { orderBy: { order: "asc" }, include: { exercise: true } } },
    }),
    prisma.trainingSession.findMany({
      where: {
        userId,
        kind: "GYM",
        status: "COMPLETED",
        templateId: null,
        date: { gte: startOfDayInstant(addDays(dayKey(), -REPEAT_DAYS)) },
        exercises: { some: {} },
      },
      orderBy: { date: "desc" },
      include: {
        exercises: {
          orderBy: { order: "asc" },
          include: { exercise: true, sets: { where: { isWarmup: false }, orderBy: { order: "asc" } } },
        },
      },
    }),
  ])

  // Um treino por nome: o modelo vale mais, depois a vez mais recente.
  const key = (name: string) => name.trim().toLocaleLowerCase("pt-BR")
  const seen = new Set(templates.map((t) => key(t.name)))
  const repeats = sessions
    .filter((s) => {
      if (seen.has(key(s.title))) return false
      seen.add(key(s.title))
      return true
    })
    .slice(0, REPEAT_LIMIT)

  const used = [...templates, ...repeats].flatMap((w) => w.exercises.map((e) => e.exerciseId))
  const last = await lastSetsFor(userId, [...new Set(used)])
  const base = (e: (typeof templates)[number]["exercises"][number]["exercise"]) => {
    const logger = exerciseForLogger(e, null, last.get(e.id))
    return {
      exerciseId: e.id,
      name: e.name,
      tracking: e.tracking,
      countsVolume: logger.countsVolume,
      last: logger.last,
    }
  }

  return [
    ...templates.map((t) => ({
      id: t.id,
      templateId: t.id,
      name: t.name,
      doneAt: null,
      exercises: t.exercises.map((item) => {
        const { exercise } = item
        const previous = appSets(exercise.tracking, last.get(exercise.id) ?? [])
        const [first] = trackingColumns[exercise.tracking]
        const target =
          first === "reps" ? (item.targetRepsMax ?? item.targetRepsMin) : first === "durationSec" ? item.targetSeconds : null
        // As séries do modelo, com os números da última vez como dica (ou a meta).
        const sets = Array.from({ length: item.targetSets ?? (previous.length || 3) }, (_, i) => {
          return previous[i] ?? previous.at(-1) ?? { a: target, b: null, side: null }
        })
        return { ...base(exercise), target: targetLabel(item), sets }
      }),
    })),
    ...repeats.map((s) => ({
      id: s.id,
      templateId: null,
      name: s.title,
      doneAt: s.date.toISOString(),
      exercises: s.exercises
        .filter((item) => item.sets.length)
        .map((item) => ({ ...base(item.exercise), target: null, sets: appSets(item.exercise.tracking, item.sets) })),
    })),
  ].filter((w) => w.exercises.length)
}

const trackings = ["REPS_LOAD", "REPS_ONLY", "REPS_HEIGHT", "TIME", "DISTANCE"] as const satisfies ExerciseTracking[]

export const customWorkoutSchema = z.object({
  /** Id gerado no iPhone: reenviar o mesmo treino não duplica. */
  id: z.string().trim().min(8).max(64),
  /** Modelo de onde o treino saiu, quando não foi montado do zero. */
  templateId: z.string().max(64).nullable().optional(),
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

/** O modelo do atleta (se ainda existe) e o planejado do dia que ele cumpre. */
async function planFor(templateId: string, endedAt: Date, userId: string) {
  const template = await prisma.workoutTemplate.findFirst({ where: { id: templateId, userId }, select: { id: true } })
  if (!template) return null
  const day = dayKey(endedAt)
  const planned = await prisma.trainingSession.findFirst({
    where: {
      userId,
      status: "PLANNED",
      kind: "GYM",
      templateId,
      date: { gte: startOfDayInstant(day), lt: startOfDayInstant(addDays(day, 1)) },
    },
    orderBy: { date: "asc" },
    select: { id: true },
  })
  return { templateId, plannedSessionId: planned?.id ?? null }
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

  const plan = input.templateId ? await planFor(input.templateId, endedAt, userId) : null

  try {
    const session = await logSession(
      {
        // Montado do zero fica fora do plano, como no site.
        plannedSessionId: plan?.plannedSessionId ?? null,
        templateId: plan?.templateId ?? null,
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
