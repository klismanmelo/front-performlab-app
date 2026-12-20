/**
 * Exercícios oficiais que já vinham no app (treinos A/B/C padrão). Entram
 * aprovados e com a classificação preenchida; o resto do catálogo chega como
 * rascunho pela importação e passa pela curadoria.
 *
 * Recebe o cliente do Prisma como parâmetro e não importa lib/db.ts, para o
 * seed (fora do Next) poder usar também.
 */
import type {
  ExerciseCategory,
  ExerciseLevel,
  ExerciseMechanic,
  ExerciseTracking,
  ImpactLevel,
  Laterality,
  MovementPattern,
  PrismaClient,
} from "../../generated/prisma/client"
import { ensureExerciseTaxonomy, loadTaxonomyIds } from "./catalog"

export type DefaultExercise = {
  slug: string
  name: string
  nameEn: string
  category: ExerciseCategory
  tracking: ExerciseTracking
  countsVolume?: boolean
  level: ExerciseLevel
  movementPattern: MovementPattern
  mechanic: ExerciseMechanic
  laterality: Laterality
  fatigueCost: number
  impact: ImpactLevel
  eccentricFocus?: boolean
  /** Slugs de lib/exercises/catalog.ts. */
  primary: string[]
  secondary?: string[]
  equipment: string[]
  tags: string[]
}

export const defaultExercises: DefaultExercise[] = [
  {
    slug: "agachamento-livre", name: "Agachamento livre", nameEn: "Barbell Squat",
    category: "STRENGTH", tracking: "REPS_LOAD", level: "INTERMEDIATE", movementPattern: "SQUAT",
    mechanic: "COMPOUND", laterality: "BILATERAL", fatigueCost: 5, impact: "LOW",
    primary: ["quadriceps", "gluteos"], secondary: ["adutores", "lombar", "abdomen"],
    equipment: ["barra"], tags: ["forca", "academia", "futebol", "md-minus-4"],
  },
  {
    slug: "levantamento-terra", name: "Levantamento terra", nameEn: "Barbell Deadlift",
    category: "STRENGTH", tracking: "REPS_LOAD", level: "INTERMEDIATE", movementPattern: "HINGE",
    mechanic: "COMPOUND", laterality: "BILATERAL", fatigueCost: 5, impact: "LOW",
    primary: ["isquiotibiais", "gluteos", "lombar"], secondary: ["trapezio", "antebraco", "quadriceps"],
    equipment: ["barra"], tags: ["forca", "academia", "md-minus-4"],
  },
  {
    slug: "supino-reto", name: "Supino reto", nameEn: "Barbell Bench Press - Medium Grip",
    category: "STRENGTH", tracking: "REPS_LOAD", level: "BEGINNER", movementPattern: "PUSH_HORIZONTAL",
    mechanic: "COMPOUND", laterality: "BILATERAL", fatigueCost: 3, impact: "LOW",
    primary: ["peitoral"], secondary: ["triceps", "ombros"],
    equipment: ["barra", "banco"], tags: ["forca", "hipertrofia", "academia"],
  },
  {
    slug: "supino-inclinado", name: "Supino inclinado", nameEn: "Barbell Incline Bench Press - Medium Grip",
    category: "STRENGTH", tracking: "REPS_LOAD", level: "BEGINNER", movementPattern: "PUSH_HORIZONTAL",
    mechanic: "COMPOUND", laterality: "BILATERAL", fatigueCost: 3, impact: "LOW",
    primary: ["peitoral"], secondary: ["ombros", "triceps"],
    equipment: ["barra", "banco"], tags: ["forca", "hipertrofia", "academia"],
  },
  {
    slug: "barra-fixa", name: "Barra fixa", nameEn: "Pullups",
    category: "STRENGTH", tracking: "REPS_LOAD", level: "INTERMEDIATE", movementPattern: "PULL_VERTICAL",
    mechanic: "COMPOUND", laterality: "BILATERAL", fatigueCost: 3, impact: "LOW",
    primary: ["dorsais"], secondary: ["biceps", "meio-das-costas", "antebraco"],
    equipment: ["barra-fixa"], tags: ["forca", "academia"],
  },
  {
    slug: "face-pull", name: "Face pull", nameEn: "Face Pull",
    category: "STRENGTH", tracking: "REPS_LOAD", level: "BEGINNER", movementPattern: "PULL_HORIZONTAL",
    mechanic: "COMPOUND", laterality: "BILATERAL", fatigueCost: 1, impact: "LOW",
    primary: ["ombros", "manguito-rotador"], secondary: ["meio-das-costas", "trapezio"],
    equipment: ["polia"], tags: ["estabilidade", "prevencao", "academia"],
  },
  {
    slug: "remada-curvada", name: "Remada curvada", nameEn: "Bent Over Barbell Row",
    category: "STRENGTH", tracking: "REPS_LOAD", level: "INTERMEDIATE", movementPattern: "PULL_HORIZONTAL",
    mechanic: "COMPOUND", laterality: "BILATERAL", fatigueCost: 3, impact: "LOW",
    primary: ["meio-das-costas", "dorsais"], secondary: ["biceps", "lombar"],
    equipment: ["barra"], tags: ["forca", "hipertrofia", "academia"],
  },
  {
    slug: "desenvolvimento-halteres", name: "Desenvolvimento com halteres", nameEn: "Dumbbell Shoulder Press",
    category: "STRENGTH", tracking: "REPS_LOAD", level: "BEGINNER", movementPattern: "PUSH_VERTICAL",
    mechanic: "COMPOUND", laterality: "BILATERAL", fatigueCost: 2, impact: "LOW",
    primary: ["ombros"], secondary: ["triceps"],
    equipment: ["halteres", "banco"], tags: ["forca", "hipertrofia", "academia"],
  },
  {
    slug: "afundo-bulgaro", name: "Afundo búlgaro", nameEn: "Bulgarian Split Squat",
    category: "STRENGTH", tracking: "REPS_LOAD", level: "INTERMEDIATE", movementPattern: "LUNGE",
    mechanic: "COMPOUND", laterality: "UNILATERAL", fatigueCost: 4, impact: "LOW",
    primary: ["quadriceps", "gluteos"], secondary: ["adutores", "abdutores"],
    equipment: ["halteres", "banco"], tags: ["forca", "estabilidade", "futebol", "academia", "md-minus-4"],
  },
  {
    slug: "flexao-nordica", name: "Flexão nórdica", nameEn: "Nordic Hamstring Curl",
    category: "STRENGTH", tracking: "REPS_ONLY", countsVolume: false, level: "INTERMEDIATE",
    movementPattern: "ISOLATION", mechanic: "ISOLATION", laterality: "BILATERAL", fatigueCost: 4,
    impact: "LOW", eccentricFocus: true,
    primary: ["isquiotibiais"], secondary: ["gluteos"],
    equipment: ["peso-corporal"], tags: ["forca", "prevencao", "futebol", "md-minus-4", "md-minus-3"],
  },
  {
    slug: "salto-na-caixa", name: "Salto na caixa", nameEn: "Box Jump (Multiple Response)",
    category: "POWER", tracking: "REPS_HEIGHT", countsVolume: false, level: "BEGINNER",
    movementPattern: "JUMP", mechanic: "COMPOUND", laterality: "BILATERAL", fatigueCost: 2, impact: "MEDIUM",
    primary: ["quadriceps", "gluteos"], secondary: ["panturrilha", "isquiotibiais"],
    equipment: ["caixa-salto"], tags: ["potencia", "futebol", "academia", "md-minus-3"],
  },
  {
    slug: "prancha-lateral", name: "Prancha lateral", nameEn: "Side Bridge",
    category: "CORE", tracking: "TIME", countsVolume: false, level: "BEGINNER",
    movementPattern: "ANTI_EXTENSION", mechanic: "ISOLATION", laterality: "UNILATERAL", fatigueCost: 1,
    impact: "LOW",
    primary: ["obliquos"], secondary: ["abdomen", "abdutores"],
    equipment: ["peso-corporal"], tags: ["estabilidade", "prevencao", "futebol", "academia", "md-minus-1"],
  },
  {
    // Tiros do treino intervalado (lib/intervals.ts): cada tiro é uma série em segundos.
    slug: "vai-e-volta-10m", name: "Vai e volta 10 m", nameEn: "10 m Shuttle Run",
    category: "CONDITIONING", tracking: "TIME", countsVolume: false, level: "INTERMEDIATE",
    movementPattern: "CHANGE_OF_DIRECTION", mechanic: "COMPOUND", laterality: "BILATERAL", fatigueCost: 4,
    impact: "HIGH",
    primary: ["quadriceps", "isquiotibiais", "gluteos"], secondary: ["panturrilha", "adutores", "flexores-do-quadril"],
    equipment: ["cones"], tags: ["resistencia", "agilidade", "futebol"],
  },
]

/**
 * Garante os catálogos (músculos, equipamentos, tags) e os exercícios padrão
 * aprovados. Acha o exercício pelo slug ou, nas bases antigas, pelo nome;
 * preenche o que falta sem mexer no que a curadoria já editou. Pode rodar
 * mais de uma vez.
 */
export async function ensureDefaultCatalog(db: PrismaClient) {
  await ensureExerciseTaxonomy(db)
  const ids = await loadTaxonomyIds(db)

  for (const d of defaultExercises) {
    const existing = await db.exercise.findFirst({
      where: { userId: null, OR: [{ slug: d.slug }, { name: d.name }] },
      select: { id: true, slug: true, _count: { select: { muscles: true, equipment: true, tags: true } } },
    })

    const fields = {
      slug: d.slug,
      name: d.name,
      nameEn: d.nameEn,
      category: d.category,
      tracking: d.tracking,
      countsVolume: d.countsVolume ?? true,
      level: d.level,
      movementPattern: d.movementPattern,
      mechanic: d.mechanic,
      laterality: d.laterality,
      fatigueCost: d.fatigueCost,
      impact: d.impact,
      eccentricFocus: d.eccentricFocus ?? false,
      source: "PRIME" as const,
      status: "APPROVED" as const,
    }

    let id: string
    if (!existing) {
      id = (await db.exercise.create({ data: { ...fields, reviewedAt: new Date() }, select: { id: true } })).id
    } else if (!existing.slug) {
      // Exercício padrão de antes do banco de exercícios: completa a ficha.
      id = (await db.exercise.update({ where: { id: existing.id }, data: fields, select: { id: true } })).id
    } else {
      id = existing.id
    }

    const counts = existing?._count ?? { muscles: 0, equipment: 0, tags: 0 }
    if (counts.muscles === 0) {
      const rows = [
        ...d.primary.map((slug) => ({ slug, role: "PRIMARY" as const })),
        ...(d.secondary ?? []).map((slug) => ({ slug, role: "SECONDARY" as const })),
      ]
      await db.exerciseMuscle.createMany({
        data: rows.map((r) => ({ exerciseId: id, muscleId: ids.muscleBySlug.get(r.slug)!, role: r.role })),
        skipDuplicates: true,
      })
    }
    if (counts.equipment === 0) {
      await db.exerciseEquipment.createMany({
        data: d.equipment.map((slug) => ({ exerciseId: id, equipmentId: ids.equipmentBySlug.get(slug)! })),
        skipDuplicates: true,
      })
    }
    if (counts.tags === 0) {
      await db.exerciseTag.createMany({
        data: d.tags.map((slug) => ({ exerciseId: id, tagId: ids.tagBySlug.get(slug)! })),
        skipDuplicates: true,
      })
    }
  }
}
