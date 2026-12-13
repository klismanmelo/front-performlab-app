/**
 * Dados iniciais: catálogo padrão de exercícios e, para a primeira conta, os
 * treinos A/B/C e o plano do resto da semana.
 * Não cria treinos "feitos": o histórico é só o que você registrar.
 * Pode rodar quantas vezes quiser: `npm run db:seed`.
 */
import "dotenv/config"

import { PrismaPg } from "@prisma/adapter-pg"

import { addDays, dayKey, startOfDayInstant, weekStartKey } from "../lib/dates"

import {
  PrismaClient,
  type ExerciseCategory,
  type ExerciseTracking,
} from "../generated/prisma/client"

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
})

const exercises: {
  name: string
  category: ExerciseCategory
  tracking: ExerciseTracking
  countsVolume?: boolean
}[] = [
  { name: "Agachamento livre", category: "STRENGTH", tracking: "REPS_LOAD" },
  { name: "Levantamento terra", category: "STRENGTH", tracking: "REPS_LOAD" },
  { name: "Supino reto", category: "STRENGTH", tracking: "REPS_LOAD" },
  { name: "Supino inclinado", category: "STRENGTH", tracking: "REPS_LOAD" },
  { name: "Barra fixa", category: "STRENGTH", tracking: "REPS_LOAD" },
  { name: "Face pull", category: "STRENGTH", tracking: "REPS_LOAD" },
  { name: "Remada curvada", category: "STRENGTH", tracking: "REPS_LOAD" },
  { name: "Desenvolvimento com halteres", category: "STRENGTH", tracking: "REPS_LOAD" },
  { name: "Afundo búlgaro", category: "STRENGTH", tracking: "REPS_LOAD" },
  { name: "Flexão nórdica", category: "STRENGTH", tracking: "REPS_ONLY", countsVolume: false },
  { name: "Salto na caixa", category: "POWER", tracking: "REPS_HEIGHT", countsVolume: false },
  { name: "Prancha lateral", category: "CORE", tracking: "TIME", countsVolume: false },
]

type Target = {
  exercise: string
  sets: number
  reps?: [number, number]
  seconds?: number
  rir?: number
  rest: number
}

const templates: { name: string; exercises: Target[] }[] = [
  {
    name: "Treino A · inferiores + core",
    exercises: [
      { exercise: "Agachamento livre", sets: 4, reps: [5, 5], rir: 2, rest: 180 },
      { exercise: "Levantamento terra", sets: 3, reps: [6, 6], rir: 2, rest: 180 },
      { exercise: "Afundo búlgaro", sets: 3, reps: [8, 10], rest: 90 },
      { exercise: "Flexão nórdica", sets: 3, reps: [4, 6], rest: 90 },
      { exercise: "Prancha lateral", sets: 3, seconds: 30, rest: 45 },
    ],
  },
  {
    name: "Treino B · superiores",
    exercises: [
      { exercise: "Supino inclinado", sets: 4, reps: [8, 8], rir: 2, rest: 120 },
      { exercise: "Remada curvada", sets: 4, reps: [8, 10], rest: 120 },
      { exercise: "Desenvolvimento com halteres", sets: 3, reps: [10, 12], rest: 90 },
      { exercise: "Face pull", sets: 3, reps: [15, 15], rest: 45 },
    ],
  },
  {
    name: "Treino C · potência + superiores",
    exercises: [
      { exercise: "Salto na caixa", sets: 3, reps: [3, 3], rest: 90 },
      { exercise: "Barra fixa", sets: 4, reps: [5, 8], rest: 120 },
      { exercise: "Supino reto", sets: 3, reps: [6, 8], rir: 2, rest: 120 },
      { exercise: "Face pull", sets: 3, reps: [15, 15], rest: 45 },
      { exercise: "Prancha lateral", sets: 3, seconds: 30, rest: 45 },
    ],
  },
]

/** Semana-modelo (segunda = 0). */
const weekPlan: { day: number; template?: string; title: string; kind: "GYM" | "FOOTBALL" | "RECOVERY" }[] = [
  { day: 0, template: "Treino A · inferiores + core", title: "Treino A · inferiores + core", kind: "GYM" },
  { day: 1, title: "Campo · técnica + intervalado", kind: "FOOTBALL" },
  { day: 2, template: "Treino B · superiores", title: "Treino B · superiores", kind: "GYM" },
  { day: 3, title: "Jogo", kind: "FOOTBALL" },
  { day: 4, template: "Treino C · potência + superiores", title: "Treino C · potência + superiores", kind: "GYM" },
  { day: 5, title: "Jogo", kind: "FOOTBALL" },
  { day: 6, title: "Descanso ativo · caminhada", kind: "RECOVERY" },
]

async function main() {
  for (const exercise of exercises) {
    const existing = await prisma.exercise.findFirst({
      where: { userId: null, name: exercise.name },
    })
    if (existing) continue
    await prisma.exercise.create({
      data: { ...exercise, countsVolume: exercise.countsVolume ?? true },
    })
  }

  // O seed não cria conta: a conta vem do cadastro ou do `npm run auth:owner`.
  // Os treinos-modelo vão para a primeira conta.
  const athlete = await prisma.user.findFirst({ orderBy: { createdAt: "asc" } })
  if (!athlete) {
    console.info(
      "Seed ok: catálogo de exercícios. Ainda não há conta: rode `npm run auth:owner` (ou crie em /cadastro) e rode o seed de novo para os treinos A/B/C."
    )
    return
  }

  const catalog = new Map(
    (await prisma.exercise.findMany({ where: { userId: null } })).map((e) => [e.name, e.id])
  )
  const templateIds = new Map<string, string>()
  for (const t of templates) {
    const existing = await prisma.workoutTemplate.findUnique({
      where: { userId_name: { userId: athlete.id, name: t.name } },
    })
    if (existing) {
      templateIds.set(t.name, existing.id)
      continue
    }
    const created = await prisma.workoutTemplate.create({
      data: {
        userId: athlete.id,
        name: t.name,
        kind: "GYM",
        exercises: {
          create: t.exercises.map((e, order) => ({
            order,
            exerciseId: catalog.get(e.exercise)!,
            targetSets: e.sets,
            targetRepsMin: e.reps?.[0] ?? null,
            targetRepsMax: e.reps?.[1] ?? null,
            targetSeconds: e.seconds ?? null,
            targetRir: e.rir ?? null,
            restSeconds: e.rest,
          })),
        },
      },
    })
    templateIds.set(t.name, created.id)
  }

  // Plano de hoje até domingo, só se a semana ainda não tem nada planejado.
  const today = dayKey()
  const monday = weekStartKey(today)
  const weekCount = await prisma.trainingSession.count({
    where: {
      userId: athlete.id,
      date: { gte: startOfDayInstant(monday), lt: startOfDayInstant(addDays(monday, 7)) },
    },
  })
  if (weekCount === 0) {
    for (const item of weekPlan) {
      const key = addDays(monday, item.day)
      if (key < today) continue
      await prisma.trainingSession.create({
        data: {
          userId: athlete.id,
          templateId: item.template ? templateIds.get(item.template) : null,
          kind: item.kind,
          status: "PLANNED",
          title: item.title,
          // 18h no horário local
          date: new Date(startOfDayInstant(key).getTime() + 18 * 3600 * 1000),
        },
      })
    }
  }

  const [exerciseCount, templateCount, plannedCount] = await Promise.all([
    prisma.exercise.count(),
    prisma.workoutTemplate.count(),
    prisma.trainingSession.count({ where: { status: "PLANNED" } }),
  ])
  console.log(
    `Seed ok: ${exerciseCount} exercícios, ${templateCount} treinos-modelo, ${plannedCount} sessões planejadas.`
  )
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
