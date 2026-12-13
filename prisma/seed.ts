/**
 * Dados iniciais: catálogo padrão de exercícios e, para a primeira conta, os
 * treinos A/B/C e o plano do resto da semana (lib/default-plan.ts, o mesmo que
 * a tela de boas-vindas cria para cada conta nova).
 * Não cria treinos "feitos": o histórico é só o que você registrar.
 * Pode rodar quantas vezes quiser: `npm run db:seed`.
 */
import "dotenv/config"

import { PrismaPg } from "@prisma/adapter-pg"

import { createDefaultPlan, ensureDefaultCatalog } from "../lib/default-plan"
import { PrismaClient } from "../generated/prisma/client"

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
})

async function main() {
  await ensureDefaultCatalog(prisma)

  // O seed não cria conta: a conta vem do cadastro ou do `npm run auth:owner`.
  // Os treinos-modelo vão para a primeira conta.
  const athlete = await prisma.user.findFirst({ orderBy: { createdAt: "asc" } })
  if (!athlete) {
    console.info(
      "Seed ok: catálogo de exercícios. Ainda não há conta: rode `npm run auth:owner` (ou crie em /cadastro) e rode o seed de novo para os treinos A/B/C."
    )
    return
  }
  await createDefaultPlan(prisma, athlete.id)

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
