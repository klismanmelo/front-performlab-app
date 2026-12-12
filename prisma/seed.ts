/**
 * Dados iniciais: catálogo padrão de exercícios e um atleta local
 * (enquanto o login via Strava não existe). Pode rodar quantas vezes quiser:
 * `npm run db:seed`.
 */
import "dotenv/config"

import { PrismaPg } from "@prisma/adapter-pg"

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
  { name: "Flexão nórdica", category: "STRENGTH", tracking: "REPS_ONLY", countsVolume: false },
  { name: "Salto na caixa", category: "POWER", tracking: "REPS_HEIGHT", countsVolume: false },
  { name: "Prancha lateral", category: "CORE", tracking: "TIME", countsVolume: false },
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

  const athlete = await prisma.user.findFirst()
  if (!athlete) {
    await prisma.user.create({
      data: {
        name: "Atleta",
        equipment: ["Colete 10 kg", "Minibands", "Academia completa"],
      },
    })
  }

  const [exerciseCount, userCount] = await Promise.all([
    prisma.exercise.count(),
    prisma.user.count(),
  ])
  console.log(`Seed ok: ${exerciseCount} exercícios, ${userCount} atleta(s).`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
