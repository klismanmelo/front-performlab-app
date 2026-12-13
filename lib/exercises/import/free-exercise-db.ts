/**
 * Importação do free-exercise-db (https://github.com/yuhonas/free-exercise-db).
 *
 * Licença: o texto (JSON) é domínio público (Unlicense). As FOTOS do projeto
 * não têm direitos confirmados, então não são importadas: a mídia do Prime
 * Atleta é própria.
 *
 * Tudo entra no catálogo oficial como DRAFT, invisível para o atleta até a
 * curadoria traduzir, completar e aprovar. Os nomes e passos ficam em inglês
 * (o original fica também em `nameEn` para casar com a base); músculos,
 * equipamentos, categoria, nível e tags já são mapeados para os catálogos em
 * português.
 *
 * Reimportar é seguro: atualiza só rascunhos ainda não revisados e nunca toca
 * em exercício que a curadoria já mexeu (status diferente de DRAFT).
 */
import type {
  ExerciseCategory,
  ExerciseLevel,
  ExerciseMechanic,
  ExerciseTracking,
  PrismaClient,
} from "../../../generated/prisma/client"
import { loadTaxonomyIds } from "../catalog"
import { ensureDefaultCatalog } from "../defaults"

/** Versão fixa da base: trocar aqui para importar uma release mais nova. */
export const FREE_EXERCISE_DB_VERSION = "v1.1.0"
export const FREE_EXERCISE_DB_URL = `https://raw.githubusercontent.com/yuhonas/free-exercise-db/${FREE_EXERCISE_DB_VERSION}/dist/exercises.json`
const LICENSE = "Unlicense (domínio público)"
const LICENSE_AUTHOR = "yuhonas/free-exercise-db, a partir de wrkout/exercises.json"

export type FreeExercise = {
  id: string
  name: string
  force: "push" | "pull" | "static" | null
  level: "beginner" | "intermediate" | "expert"
  mechanic: "compound" | "isolation" | null
  equipment: string | null
  primaryMuscles: string[]
  secondaryMuscles: string[]
  instructions: string[]
  category: string
  images: string[]
}

export function parseFreeExercises(json: unknown): FreeExercise[] {
  if (!Array.isArray(json)) throw new Error("exercises.json deveria ser uma lista")
  return json.map((raw, i) => {
    const x = raw as Partial<FreeExercise>
    if (typeof x.id !== "string" || typeof x.name !== "string" || typeof x.category !== "string") {
      throw new Error(`Exercício ${i} sem id, name ou category`)
    }
    return {
      id: x.id,
      name: x.name.trim(),
      force: x.force ?? null,
      level: x.level ?? "beginner",
      mechanic: x.mechanic ?? null,
      equipment: x.equipment ?? null,
      primaryMuscles: x.primaryMuscles ?? [],
      secondaryMuscles: x.secondaryMuscles ?? [],
      instructions: (x.instructions ?? []).map((s) => s.trim()).filter(Boolean),
      category: x.category,
      images: x.images ?? [],
    }
  })
}

const levelMap: Record<FreeExercise["level"], ExerciseLevel> = {
  beginner: "BEGINNER",
  intermediate: "INTERMEDIATE",
  expert: "ADVANCED",
}

/** Tag de qualidade física sugerida pela categoria da base. */
const categoryTag: Record<string, string> = {
  strength: "forca",
  powerlifting: "forca",
  strongman: "forca",
  "olympic weightlifting": "potencia",
  plyometrics: "potencia",
  stretching: "mobilidade",
  cardio: "resistencia",
}

/** Campos do exercício a partir de um item da base (sem as ligações). */
export function mapFreeExercise(x: FreeExercise) {
  let category: ExerciseCategory
  switch (x.category) {
    case "plyometrics":
    case "olympic weightlifting":
      category = "POWER"
      break
    case "stretching":
      category = "MOBILITY"
      break
    case "cardio":
      category = "CONDITIONING"
      break
    case "strength":
    case "powerlifting":
    case "strongman":
      category = x.primaryMuscles.every((m) => m === "abdominals") && x.primaryMuscles.length ? "CORE" : "STRENGTH"
      break
    default:
      category = "OTHER"
  }

  let tracking: ExerciseTracking
  if (x.category === "stretching" || x.category === "cardio" || x.force === "static") tracking = "TIME"
  else if (x.equipment === "body only" || x.category === "plyometrics") tracking = "REPS_ONLY"
  else tracking = "REPS_LOAD"

  const mechanic: ExerciseMechanic | null =
    x.mechanic === "compound" ? "COMPOUND" : x.mechanic === "isolation" ? "ISOLATION" : null

  return {
    name: x.name,
    nameEn: x.name,
    category,
    tracking,
    countsVolume: tracking === "REPS_LOAD",
    level: levelMap[x.level] ?? null,
    mechanic,
    steps: x.instructions,
    source: "FREE_EXERCISE_DB" as const,
    externalId: x.id,
    license: LICENSE,
    licenseAuthor: LICENSE_AUTHOR,
    sourceUrl: `https://github.com/yuhonas/free-exercise-db/blob/${FREE_EXERCISE_DB_VERSION}/exercises/${encodeURIComponent(x.id)}.json`,
    status: "DRAFT" as const,
  }
}

export type ImportReport = {
  total: number
  created: number
  updated: number
  /** Já revisados pela curadoria: não foram tocados. */
  keptReviewed: number
  /** Já existem no catálogo oficial com outro nome (ex.: exercícios padrão). */
  alreadyInCatalog: number
  /** Rascunhos de importações anteriores que duplicavam um exercício oficial. */
  removedDuplicates: number
  /** Nomes da base que não casaram com o catálogo de músculos/equipamentos. */
  unmapped: string[]
}

export async function importFreeExercises(
  db: PrismaClient,
  items: FreeExercise[],
  { dryRun = false, log }: { dryRun?: boolean; log?: (message: string) => void } = {}
): Promise<ImportReport> {
  // Garante catálogos e a ficha dos exercícios padrão (com `nameEn`), para
  // não importar de novo o que já existe com nome em português.
  await ensureDefaultCatalog(db)
  const ids = await loadTaxonomyIds(db)
  const unmapped = new Set<string>()

  // Exercícios oficiais de outras fontes que já representam um item da base
  // (ex.: "Agachamento livre" tem nameEn "Barbell Squat").
  const official = await db.exercise.findMany({
    where: { userId: null, source: { not: "FREE_EXERCISE_DB" }, nameEn: { not: null } },
    select: { nameEn: true },
  })
  const officialEn = new Set(official.map((e) => e.nameEn!.toLowerCase()))

  const existing = await db.exercise.findMany({
    where: { source: "FREE_EXERCISE_DB", externalId: { in: items.map((x) => x.id) } },
    select: {
      id: true,
      externalId: true,
      status: true,
      reviewedAt: true,
      _count: { select: { templateItems: true, sessionItems: true } },
    },
  })
  const byExternalId = new Map(existing.map((e) => [e.externalId!, e]))

  const report: ImportReport = {
    total: items.length,
    created: 0,
    updated: 0,
    keptReviewed: 0,
    alreadyInCatalog: 0,
    removedDuplicates: 0,
    unmapped: [],
  }

  for (const x of items) {
    const current = byExternalId.get(x.id)
    if (officialEn.has(x.name.toLowerCase())) {
      report.alreadyInCatalog++
      // Rascunho duplicado de uma importação anterior: some se ninguém usa.
      const unused = current && current._count.templateItems === 0 && current._count.sessionItems === 0
      if (current && unused && current.status === "DRAFT" && !current.reviewedAt) {
        if (!dryRun) await db.exercise.delete({ where: { id: current.id } })
        report.removedDuplicates++
      }
      continue
    }
    if (current && (current.status !== "DRAFT" || current.reviewedAt)) {
      report.keptReviewed++
      continue
    }

    const data = mapFreeExercise(x)
    const muscleRows = new Map<string, "PRIMARY" | "SECONDARY">()
    for (const m of x.primaryMuscles) {
      const id = ids.muscleByEn.get(m)
      if (id) muscleRows.set(id, "PRIMARY")
      else unmapped.add(`músculo: ${m}`)
    }
    for (const m of x.secondaryMuscles) {
      const id = ids.muscleByEn.get(m)
      if (id && !muscleRows.has(id)) muscleRows.set(id, "SECONDARY")
      else if (!id) unmapped.add(`músculo: ${m}`)
    }
    const equipmentId = x.equipment ? ids.equipmentByEn.get(x.equipment) : undefined
    if (x.equipment && !equipmentId && x.equipment !== "other") unmapped.add(`equipamento: ${x.equipment}`)
    const tagSlug = categoryTag[x.category]
    const tagId = tagSlug ? ids.tagBySlug.get(tagSlug) : undefined

    if (dryRun) {
      if (current) report.updated++
      else report.created++
      continue
    }

    await db.$transaction(async (tx) => {
      const exercise = current
        ? await tx.exercise.update({ where: { id: current.id }, data, select: { id: true } })
        : await tx.exercise.create({ data, select: { id: true } })
      if (current) {
        await tx.exerciseMuscle.deleteMany({ where: { exerciseId: exercise.id } })
        await tx.exerciseEquipment.deleteMany({ where: { exerciseId: exercise.id } })
        await tx.exerciseTag.deleteMany({ where: { exerciseId: exercise.id } })
      }
      if (muscleRows.size) {
        await tx.exerciseMuscle.createMany({
          data: [...muscleRows].map(([muscleId, role]) => ({ exerciseId: exercise.id, muscleId, role })),
        })
      }
      if (equipmentId) {
        await tx.exerciseEquipment.create({ data: { exerciseId: exercise.id, equipmentId } })
      }
      if (tagId) {
        await tx.exerciseTag.create({ data: { exerciseId: exercise.id, tagId } })
      }
    })
    if (current) report.updated++
    else report.created++
    if ((report.created + report.updated) % 100 === 0) {
      log?.(`  ${report.created + report.updated} exercícios gravados...`)
    }
  }

  report.unmapped = [...unmapped].sort()
  return report
}
