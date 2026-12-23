import { z } from "zod"

import type { ExerciseTracking, Prisma } from "@/generated/prisma/client"
import { prisma } from "@/lib/db"
import { addDays, dayKey, shortDateLabel, startOfDayInstant } from "@/lib/dates"
import { formatNumber } from "@/lib/format"
import { visibleExercisesWhere } from "@/lib/exercises/visibility"
import { sessionWindow, type WeatherLocation } from "@/lib/weather"
import { getCurrentAthleteId } from "./athlete"
import { fetchWeather, getWeatherPlace, weatherLocationSchema } from "./weather"

/* ----------------------------- Colunas da série ---------------------------- */

export type SetField = "reps" | "loadKg" | "heightCm" | "durationSec" | "distanceM" | "side"

/** Quais dois campos cada tipo de exercício mostra na tela de registro. */
export const trackingColumns: Record<ExerciseTracking, [SetField, SetField]> = {
  REPS_LOAD: ["reps", "loadKg"],
  REPS_ONLY: ["reps", "loadKg"],
  REPS_HEIGHT: ["reps", "heightCm"],
  TIME: ["durationSec", "side"],
  DISTANCE: ["distanceM", "durationSec"],
}

export const fieldLabels: Record<SetField, string> = {
  reps: "Reps",
  loadKg: "Carga (kg)",
  heightCm: "Altura (cm)",
  durationSec: "Tempo (s)",
  distanceM: "Distância (m)",
  side: "Lado",
}

const sideLabels = { LEFT: "E", RIGHT: "D", BOTH: "E/D" } as const

export type SetValues = {
  reps: number | null
  loadKg: number | null
  heightCm: number | null
  durationSec: number | null
  distanceM: number | null
  side: keyof typeof sideLabels | null
}

function fieldToText(set: SetValues, field: SetField): string {
  if (field === "side") return set.side ? sideLabels[set.side] : ""
  const value = set[field]
  return value === null ? "" : formatNumber(value, 2)
}

/* ------------------------------- Textos de meta ---------------------------- */

type TemplateTarget = {
  targetSets: number | null
  targetRepsMin: number | null
  targetRepsMax: number | null
  targetRir: number | null
  targetSeconds: number | null
  restSeconds: number | null
}

export function targetLabel(t: TemplateTarget) {
  const parts: string[] = []
  const reps =
    t.targetRepsMin && t.targetRepsMax && t.targetRepsMin !== t.targetRepsMax
      ? `${t.targetRepsMin}–${t.targetRepsMax}`
      : (t.targetRepsMax ?? t.targetRepsMin)
  if (t.targetSets && reps) parts.push(`${t.targetSets} × ${reps}`)
  else if (t.targetSets && t.targetSeconds) parts.push(`${t.targetSets} × ${t.targetSeconds} s`)
  else if (t.targetSets) parts.push(`${t.targetSets} séries`)
  if (t.targetRir !== null) parts.push(`RIR ${t.targetRir}`)
  if (t.restSeconds)
    parts.push(
      `descanso ${t.restSeconds >= 60 && t.restSeconds % 60 === 0 ? `${t.restSeconds / 60} min` : `${t.restSeconds} s`}`
    )
  return parts.length ? `Meta ${parts.join(" · ")}` : "Sem meta definida"
}

function lastLabel(tracking: ExerciseTracking, sets: SetValues[]) {
  if (!sets.length) return "Primeira vez"
  const n = sets.length
  if (tracking === "TIME") {
    const best = Math.max(...sets.map((s) => s.durationSec ?? 0))
    return `Última vez: ${n} × ${best} s`
  }
  if (tracking === "DISTANCE") {
    const best = Math.max(...sets.map((s) => s.distanceM ?? 0))
    return `Última vez: ${n} × ${formatNumber(best)} m`
  }
  const reps = Math.max(...sets.map((s) => s.reps ?? 0))
  if (tracking === "REPS_HEIGHT") {
    const h = Math.max(...sets.map((s) => s.heightCm ?? 0))
    return `Última vez: ${n} × ${reps} · ${formatNumber(h)} cm`
  }
  const load = Math.max(...sets.map((s) => s.loadKg ?? 0))
  if (!load) return `Última vez: ${n} × ${reps} · peso corporal`
  return `Última vez: ${n} × ${reps} · ${formatNumber(load)} kg`
}

/* -------------------------------- Consultas -------------------------------- */

export async function listTemplates() {
  const userId = await getCurrentAthleteId()
  return prisma.workoutTemplate.findMany({
    where: { userId },
    orderBy: { name: "asc" },
    select: { id: true, name: true, kind: true, _count: { select: { exercises: true } } },
  })
}

export async function listExercises() {
  const userId = await getCurrentAthleteId()
  return prisma.exercise.findMany({
    where: visibleExercisesWhere(userId),
    orderBy: { name: "asc" },
    select: { id: true, name: true, category: true, tracking: true, countsVolume: true },
  })
}

/** Séries da última sessão concluída em que o exercício apareceu. */
export async function lastSetsFor(userId: string, exerciseIds: string[]) {
  const result = new Map<string, SetValues[]>()
  if (!exerciseIds.length) return result
  const items = await prisma.sessionExercise.findMany({
    where: {
      exerciseId: { in: exerciseIds },
      session: { userId, status: "COMPLETED" },
    },
    orderBy: { session: { date: "desc" } },
    select: {
      exerciseId: true,
      sets: { where: { isWarmup: false }, orderBy: { order: "asc" } },
    },
  })
  for (const item of items) {
    if (!result.has(item.exerciseId)) result.set(item.exerciseId, item.sets)
  }
  return result
}

export type LoggerExercise = {
  exerciseId: string
  name: string
  target: string
  last: string
  fields: [SetField, SetField]
  columns: [string, string]
  countsVolume: boolean
  /** Valores iniciais de cada série (texto, como nos inputs). */
  sets: [string, string][]
}

export type WorkoutForLogger = {
  plannedSessionId: string | null
  templateId: string | null
  /** Treino personalizado: fora do protocolo, título editável e sem exercícios prontos. */
  free?: boolean
  title: string
  dateLabel: string
  subtitle: string
  exercises: LoggerExercise[]
}

export function exerciseForLogger(
  exercise: { id: string; name: string; tracking: ExerciseTracking; countsVolume: boolean },
  target: TemplateTarget | null,
  last: SetValues[] | undefined
): LoggerExercise {
  const fields = trackingColumns[exercise.tracking]
  const columns: [string, string] = [
    fieldLabels[fields[0]],
    exercise.tracking === "REPS_ONLY" ? "Carga extra (kg)" : fieldLabels[fields[1]],
  ]
  let sets: [string, string][]
  if (last?.length) {
    sets = last.map((s) => [fieldToText(s, fields[0]), fieldToText(s, fields[1])])
  } else {
    const count = target?.targetSets ?? 3
    const first =
      fields[0] === "reps"
        ? String(target?.targetRepsMax ?? target?.targetRepsMin ?? "")
        : fields[0] === "durationSec"
          ? String(target?.targetSeconds ?? "")
          : ""
    const second = fields[1] === "side" ? "E/D" : exercise.tracking === "REPS_ONLY" ? "0" : ""
    sets = Array.from({ length: count }, () => [first, second])
  }
  return {
    exerciseId: exercise.id,
    name: exercise.name,
    target: target ? targetLabel(target) : "Sem meta definida",
    last: lastLabel(exercise.tracking, last ?? []),
    fields,
    columns,
    countsVolume: exercise.countsVolume && fields.includes("loadKg"),
    sets,
  }
}

/**
 * Treino para a tela de registro: o modelo pedido (`templateId`) ou o treino
 * planejado para hoje. Sem nenhum dos dois, retorna null.
 */
export async function getWorkoutForLogger(templateId?: string): Promise<WorkoutForLogger | null> {
  const userId = await getCurrentAthleteId()
  const today = dayKey()

  const planned = await prisma.trainingSession.findFirst({
    where: {
      userId,
      status: "PLANNED",
      kind: "GYM",
      templateId: templateId ? templateId : { not: null },
      date: { gte: startOfDayInstant(today), lt: startOfDayInstant(addDays(today, 1)) },
    },
    orderBy: { date: "asc" },
  })

  const id = templateId ?? planned?.templateId
  if (!id) return null

  const template = await prisma.workoutTemplate.findFirst({
    where: { id, userId },
    include: { exercises: { orderBy: { order: "asc" }, include: { exercise: true } } },
  })
  if (!template) return null

  const last = await lastSetsFor(
    userId,
    template.exercises.map((e) => e.exerciseId)
  )

  return {
    plannedSessionId: planned?.templateId === template.id ? planned.id : null,
    templateId: template.id,
    title: planned?.templateId === template.id ? planned.title : template.name,
    dateLabel: `${shortDateLabel(today)} · Academia`,
    subtitle: `${template.exercises.length} exercícios planejados`,
    exercises: template.exercises.map((item) =>
      exerciseForLogger(item.exercise, item, last.get(item.exerciseId))
    ),
  }
}

/**
 * Treino personalizado (fora do protocolo): começa vazio e o atleta adiciona os
 * exercícios. Se hoje havia outro treino planejado (ex.: "Jogo"), o Painel
 * mostra o dia como feito com este treino, e o planejado como substituído.
 */
export async function getFreeWorkout(): Promise<WorkoutForLogger> {
  const userId = await getCurrentAthleteId()
  const today = dayKey()
  const planned = await prisma.trainingSession.findFirst({
    where: {
      userId,
      status: "PLANNED",
      date: { gte: startOfDayInstant(today), lt: startOfDayInstant(addDays(today, 1)) },
    },
    orderBy: { date: "asc" },
    select: { title: true },
  })
  return {
    plannedSessionId: null,
    templateId: null,
    free: true,
    title: "Treino personalizado",
    dateLabel: `${shortDateLabel(today)} · Treino personalizado`,
    subtitle: planned ? `Fora do plano · no lugar de ${planned.title}` : "Fora do plano",
    exercises: [],
  }
}

export type FootballForLogger = {
  dateLabel: string
  /** Jogo ou campo planejado para hoje (o registro marca como feito). */
  planned: { id: string; title: string }[]
  /** Futebol gravado hoje no Apple Watch: preenche duração e horário. */
  watch: { start: string; end: string; durationMin: number; distanceKm: number | null; avgHr: number | null }[]
  /** Local padrão para o clima do jogo (null: o atleta ainda não escolheu). */
  place: WeatherLocation | null
}

/**
 * Jogo ou sessão de campo para registrar com RPE. Usa o planejado de hoje
 * (tipo futebol) e, se houver, o futebol gravado hoje no Apple Watch, para
 * já sugerir a duração e o horário (assim o treino do Watch não conta duas vezes).
 */
export async function getFootballForLogger(): Promise<FootballForLogger> {
  const userId = await getCurrentAthleteId()
  const today = dayKey()
  const range = { gte: startOfDayInstant(today), lt: startOfDayInstant(addDays(today, 1)) }
  const [planned, watch, place] = await Promise.all([
    prisma.trainingSession.findMany({
      where: { userId, status: "PLANNED", kind: "FOOTBALL", date: range },
      orderBy: { date: "asc" },
      select: { id: true, title: true },
    }),
    prisma.healthWorkout.findMany({
      where: { userId, sportType: "Soccer", start: range },
      orderBy: { start: "asc" },
      select: { start: true, end: true, durationSec: true, distanceKm: true, avgHr: true },
    }),
    getWeatherPlace(userId),
  ])
  return {
    dateLabel: `${shortDateLabel(today)} · Futebol`,
    planned,
    place,
    watch: watch.map((w) => ({
      start: w.start.toISOString(),
      end: w.end.toISOString(),
      durationMin: Math.round(w.durationSec / 60),
      distanceKm: w.distanceKm,
      avgHr: w.avgHr === null ? null : Math.round(w.avgHr),
    })),
  }
}

/** True quando hoje tem jogo ou campo planejado (a tela de treino mostra o atalho primeiro). */
export async function hasFootballPlannedToday() {
  const userId = await getCurrentAthleteId()
  const today = dayKey()
  const count = await prisma.trainingSession.count({
    where: {
      userId,
      status: "PLANNED",
      kind: "FOOTBALL",
      date: { gte: startOfDayInstant(today), lt: startOfDayInstant(addDays(today, 1)) },
    },
  })
  return count > 0
}

export const newExerciseSchema = z.object({
  name: z.string().trim().min(2).max(60),
  tracking: z.enum(["REPS_LOAD", "REPS_ONLY", "REPS_HEIGHT", "TIME", "DISTANCE"]).default("REPS_LOAD"),
})

/** Cria um exercício do atleta (ou devolve o que já existe com o mesmo nome). */
export async function createExercise(input: z.infer<typeof newExerciseSchema>, athleteId?: string) {
  const userId = athleteId ?? (await getCurrentAthleteId())
  const existing = await prisma.exercise.findFirst({
    where: { AND: [visibleExercisesWhere(userId), { name: { equals: input.name, mode: "insensitive" } }] },
    select: { id: true, name: true },
  })
  if (existing) return existing
  return prisma.exercise.create({
    data: {
      userId,
      source: "USER",
      status: "APPROVED",
      name: input.name,
      tracking: input.tracking,
      category: input.tracking === "TIME" ? "CORE" : input.tracking === "REPS_HEIGHT" ? "POWER" : "STRENGTH",
      countsVolume: input.tracking === "REPS_LOAD",
    },
    select: { id: true, name: true },
  })
}

export const newTemplateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  exercises: z
    .array(
      z.object({
        exerciseId: z.string(),
        sets: z.number().int().min(1).max(30),
        reps: z.number().int().min(1).max(500).nullable().optional(),
        seconds: z.number().int().min(1).max(36000).nullable().optional(),
      })
    )
    .min(1)
    .max(30),
})

/**
 * Salva um treino montado pelo atleta como modelo, para escolher de novo em
 * "Qual treino hoje?". Mesmo nome = atualiza o modelo existente.
 */
export async function saveTemplate(input: z.infer<typeof newTemplateSchema>, athleteId?: string) {
  const userId = athleteId ?? (await getCurrentAthleteId())
  const exercises = input.exercises.map((e, order) => ({
    order,
    exerciseId: e.exerciseId,
    targetSets: e.sets,
    targetRepsMin: e.reps ?? null,
    targetRepsMax: e.reps ?? null,
    targetSeconds: e.seconds ?? null,
  }))
  return prisma.workoutTemplate.upsert({
    where: { userId_name: { userId, name: input.name } },
    create: { userId, name: input.name, kind: "GYM", exercises: { create: exercises } },
    update: { exercises: { deleteMany: {}, create: exercises } },
    select: { id: true, name: true },
  })
}

/** Um exercício avulso para adicionar ao treino em andamento. */
export async function getExerciseForLogger(exerciseId: string) {
  const userId = await getCurrentAthleteId()
  const exercise = await prisma.exercise.findFirst({
    where: { AND: [visibleExercisesWhere(userId), { id: exerciseId }] },
  })
  if (!exercise) return null
  const last = await lastSetsFor(userId, [exercise.id])
  return exerciseForLogger(exercise, null, last.get(exercise.id))
}

/* ------------------------------ Registrar treino --------------------------- */

export const setSchema = z.object({
  reps: z.number().int().min(0).max(500).nullable().optional(),
  loadKg: z.number().min(0).max(1000).nullable().optional(),
  heightCm: z.number().min(0).max(300).nullable().optional(),
  durationSec: z.number().int().min(0).max(36000).nullable().optional(),
  distanceM: z.number().min(0).max(100000).nullable().optional(),
  side: z.enum(["LEFT", "RIGHT", "BOTH"]).nullable().optional(),
  rir: z.number().int().min(0).max(10).nullable().optional(),
  isWarmup: z.boolean().optional(),
})

export const sessionLogSchema = z.object({
  plannedSessionId: z.string().nullable().optional(),
  templateId: z.string().nullable().optional(),
  kind: z.enum(["GYM", "FOOTBALL", "CARDIO", "RECOVERY", "OTHER"]).default("GYM"),
  title: z.string().trim().min(1).max(120),
  /** Instante em que terminou; padrão: agora. */
  date: z.iso.datetime().optional(),
  /** Quando apertou "Iniciar treino"; é o que liga a sessão ao Strava. */
  startedAt: z.iso.datetime().nullable().optional(),
  durationMin: z.number().int().min(1).max(600).nullable(),
  rpe: z.number().int().min(1).max(10).nullable(),
  energy: z.number().int().min(1).max(5).nullable().optional(),
  soreness: z.number().int().min(0).max(10).nullable().optional(),
  equipment: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  notes: z.string().trim().max(2000).nullable().optional(),
  stravaActivityId: z.string().regex(/^\d+$/).nullable().optional(),
  /** Onde foi (jogo/campo): o clima das horas da sessão é buscado e guardado. */
  weatherLocation: weatherLocationSchema.nullable().optional(),
  exercises: z
    .array(z.object({ exerciseId: z.string(), notes: z.string().max(500).nullable().optional(), sets: z.array(setSchema).max(30) }))
    .max(30)
    .default([]),
})

export type SessionLogInput = z.infer<typeof sessionLogSchema>

/** Salva um treino feito. Se veio de um planejado, marca o planejado como concluído. */
export async function logSession(
  input: SessionLogInput,
  opts: { userId?: string; clientId?: string | null } = {}
) {
  // O app do iPhone entra com o token do aparelho e manda o atleta dele.
  const userId = opts.userId ?? (await getCurrentAthleteId())

  const exercises: Prisma.SessionExerciseCreateWithoutSessionInput[] = input.exercises
    .filter((e) => e.sets.length)
    .map((e, i) => ({
      order: i,
      notes: e.notes ?? null,
      exercise: { connect: { id: e.exerciseId } },
      sets: { create: e.sets.map((s, j) => ({ order: j, ...s })) },
    }))

  const date = input.date ? new Date(input.date) : new Date()
  const startedAt = input.startedAt ? new Date(input.startedAt) : null
  // O clima nunca impede salvar: se a Open-Meteo falhar, a sessão fica sem ele.
  const span = sessionWindow({ date, startedAt, durationMin: input.durationMin })
  const weather = input.weatherLocation ? await fetchWeather(input.weatherLocation, span.start, span.end) : null

  const data = {
    kind: input.kind,
    status: "COMPLETED" as const,
    title: input.title,
    date,
    startedAt,
    weather: (weather ?? undefined) as Prisma.InputJsonObject | undefined,
    durationMin: input.durationMin,
    rpe: input.rpe,
    energy: input.energy ?? null,
    soreness: input.soreness ?? null,
    equipment: input.equipment,
    notes: input.notes ?? null,
    stravaActivityId: input.stravaActivityId ?? null,
    stravaLinkMethod: input.stravaActivityId ? ("MANUAL" as const) : null,
    stravaLinkedAt: input.stravaActivityId ? new Date() : null,
    clientId: opts.clientId ?? undefined,
  }

  if (input.plannedSessionId) {
    const planned = await prisma.trainingSession.findFirst({
      where: { id: input.plannedSessionId, userId, status: "PLANNED" },
    })
    if (planned) {
      return prisma.trainingSession.update({
        where: { id: planned.id },
        data: { ...data, exercises: { deleteMany: {}, create: exercises } },
      })
    }
  }

  return prisma.trainingSession.create({
    data: {
      ...data,
      user: { connect: { id: userId } },
      template: input.templateId ? { connect: { id: input.templateId } } : undefined,
      exercises: { create: exercises },
    },
  })
}

export async function listSessions({ limit = 20, status }: { limit?: number; status?: "PLANNED" | "COMPLETED" | "SKIPPED" } = {}) {
  const userId = await getCurrentAthleteId()
  return prisma.trainingSession.findMany({
    where: { userId, status },
    orderBy: { date: "desc" },
    take: limit,
    include: {
      exercises: {
        orderBy: { order: "asc" },
        include: { exercise: { select: { name: true } }, sets: { orderBy: { order: "asc" } } },
      },
    },
  })
}
