/**
 * Aplica os rascunhos de curadoria (lib/exercises/curation) aos exercícios
 * importados: viram IN_REVIEW, prontos para um curador revisar em /curadoria.
 *
 *   npm run exercises:drafts                 # aplica nos que ainda estão DRAFT
 *   npm run exercises:drafts -- --dry-run    # só mostra o que faria
 *   npm run exercises:drafts -- --force      # reaplica nos IN_REVIEW ainda não revisados
 *
 * Rode depois do `npm run exercises:import`.
 */
import "dotenv/config"

import { PrismaPg } from "@prisma/adapter-pg"

import { applyCurationDrafts } from "../lib/exercises/curation/apply"
import { PrismaClient } from "../generated/prisma/client"

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
})

async function main() {
  const dryRun = process.argv.includes("--dry-run")
  const force = process.argv.includes("--force")
  const report = await applyCurationDrafts(prisma, undefined, { dryRun, force })
  console.info(
    [
      `Rascunhos na lista: ${report.total}${dryRun ? " (simulação, nada é gravado)" : ""}`,
      `Aplicados (agora em revisão): ${report.applied}`,
      `Já fora de rascunho (mantidos): ${report.skipped}`,
      `Progressões/regressões ligadas: ${report.relations}`,
    ].join("\n")
  )
  if (report.missing.length) {
    console.warn(`Não encontrados no banco (rode exercises:import): ${report.missing.join(", ")}`)
  }
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
