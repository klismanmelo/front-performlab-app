/**
 * Importa o free-exercise-db (domínio público) como rascunhos do catálogo.
 *
 *   npm run exercises:import                   # baixa a versão fixada e grava
 *   npm run exercises:import -- --dry-run      # só mostra o que faria
 *   npm run exercises:import -- --file ./exercises.json   # usa um arquivo local
 *
 * Tudo entra como DRAFT (invisível para os atletas) e sem fotos. Pode rodar
 * de novo: só atualiza rascunhos que a curadoria ainda não revisou. Detalhes
 * em lib/exercises/import/free-exercise-db.ts.
 */
import "dotenv/config"

import { readFile } from "node:fs/promises"

import { PrismaPg } from "@prisma/adapter-pg"

import {
  FREE_EXERCISE_DB_URL,
  importFreeExercises,
  parseFreeExercises,
} from "../lib/exercises/import/free-exercise-db"
import { PrismaClient } from "../generated/prisma/client"

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
})

function argValue(name: string) {
  const i = process.argv.indexOf(name)
  return i >= 0 ? process.argv[i + 1] : undefined
}

async function loadJson(): Promise<unknown> {
  const file = argValue("--file")
  if (file) {
    console.info(`Lendo ${file}`)
    return JSON.parse(await readFile(file, "utf8"))
  }
  console.info(`Baixando ${FREE_EXERCISE_DB_URL}`)
  const response = await fetch(FREE_EXERCISE_DB_URL)
  if (!response.ok) throw new Error(`Falha ao baixar a base: HTTP ${response.status}`)
  return response.json()
}

async function main() {
  const dryRun = process.argv.includes("--dry-run")
  const items = parseFreeExercises(await loadJson())
  console.info(`${items.length} exercícios na base${dryRun ? " (simulação, nada é gravado)" : ""}.`)

  const report = await importFreeExercises(prisma, items, { dryRun, log: console.info })

  console.info(
    [
      `Novos rascunhos: ${report.created}`,
      `Rascunhos atualizados: ${report.updated}`,
      `Já revisados (mantidos): ${report.keptReviewed}`,
      `Já no catálogo oficial: ${report.alreadyInCatalog}`,
      `Rascunhos duplicados removidos: ${report.removedDuplicates}`,
    ].join("\n")
  )
  if (report.unmapped.length) {
    console.warn(`Sem correspondência nos catálogos: ${report.unmapped.join(", ")}`)
  }
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
