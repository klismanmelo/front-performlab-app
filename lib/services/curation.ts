import "server-only"

import { z } from "zod"

import type { ExerciseStatus, Prisma } from "@/generated/prisma/client"
import { prisma } from "@/lib/db"
import { ForbiddenError, requireUserId, UnauthorizedError } from "./session"

/**
 * Curadoria do catálogo oficial de exercícios (userId nulo). Só ADMIN e
 * CURATOR acessam. Exercício só chega aos atletas com status APPROVED
 * (lib/exercises/visibility.ts).
 */


export async function getCuratorOrNull() {
  let userId: string
  try {
    userId = await requireUserId()
  } catch (error) {
    if (error instanceof UnauthorizedError) return null
    throw error
  }
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, role: true } })
  return user && (user.role === "ADMIN" || user.role === "CURATOR") ? user : null
}

export async function requireCurator() {
  const user = await getCuratorOrNull()
  if (!user) throw new ForbiddenError("Acesso só para a curadoria")
  return user
}

/* --------------------------------- Lista ---------------------------------- */

export const curationStatuses: ExerciseStatus[] = ["IN_REVIEW", "DRAFT", "APPROVED", "ARCHIVED"]
const PAGE_SIZE = 40

export async function listForCuration(filters: { status?: ExerciseStatus; q?: string; page?: number }) {
  await requireCurator()
  const status = filters.status ?? "IN_REVIEW"
  const page = Math.max(1, filters.page ?? 1)
  const q = filters.q?.trim()
  const where: Prisma.ExerciseWhereInput = {
    userId: null,
    status,
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { nameEn: { contains: q, mode: "insensitive" } },
            { aliases: { has: q } },
          ],
        }
      : {}),
  }
  const [items, total, counts] = await Promise.all([
    prisma.exercise.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }, { name: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        nameEn: true,
        category: true,
        level: true,
        source: true,
        status: true,
        updatedAt: true,
        tags: { select: { tag: { select: { name: true, group: true } } } },
      },
    }),
    prisma.exercise.count({ where }),
    prisma.exercise.groupBy({ by: ["status"], where: { userId: null }, _count: true }),
  ])
  return {
    items: items.map((e) => ({
      ...e,
      tags: e.tags.filter((t) => t.tag.group === "QUALITY" || t.tag.group === "PURPOSE").map((t) => t.tag.name),
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    status,
    counts: Object.fromEntries(counts.map((c) => [c.status, c._count])) as Partial<Record<ExerciseStatus, number>>,
  }
}

/* -------------------------------- Detalhe --------------------------------- */

export async function getForCuration(id: string) {
  await requireCurator()
  const exercise = await prisma.exercise.findFirst({
    where: { id, userId: null },
    include: {
      muscles: { select: { muscleId: true, role: true } },
      equipment: { select: { equipmentId: true, required: true } },
      tags: { select: { tagId: true, weight: true } },
      cautions: { orderBy: { region: "asc" } },
      relationsFrom: { include: { to: { select: { id: true, name: true, status: true } } } },
      relationsTo: { include: { from: { select: { id: true, name: true, status: true } } } },
      reviewedBy: { select: { name: true } },
      _count: { select: { templateItems: true, sessionItems: true } },
    },
  })
  if (!exercise) return null
  return exercise
}

export async function getTaxonomy() {
  await requireCurator()
  const [muscles, equipment, tags] = await Promise.all([
    prisma.muscle.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, region: true } }),
    prisma.equipment.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.tag.findMany({ orderBy: [{ group: "asc" }, { name: "asc" }], select: { id: true, name: true, group: true } }),
  ])
  return { muscles, equipment, tags }
}

/* -------------------------------- Edição ---------------------------------- */

const text = z.string().trim().min(1).max(300)
const list = z.array(text).max(15)

export const curationUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  aliases: list,
  purpose: z.string().trim().max(600).nullable(),
  steps: list,
  cues: list,
  commonErrors: list,
  notes: z.string().trim().max(1000).nullable(),
  category: z.enum(["STRENGTH", "POWER", "CORE", "MOBILITY", "CONDITIONING", "OTHER"]),
  tracking: z.enum(["REPS_LOAD", "REPS_ONLY", "REPS_HEIGHT", "TIME", "DISTANCE"]),
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]).nullable(),
  movementPattern: z
    .enum([
      "SQUAT", "HINGE", "LUNGE", "PUSH_HORIZONTAL", "PUSH_VERTICAL", "PULL_HORIZONTAL", "PULL_VERTICAL",
      "CARRY", "ROTATION", "ANTI_EXTENSION", "JUMP", "LANDING", "SPRINT", "CHANGE_OF_DIRECTION", "ISOLATION", "MOBILITY",
    ])
    .nullable(),
  mechanic: z.enum(["COMPOUND", "ISOLATION"]).nullable(),
  laterality: z.enum(["BILATERAL", "UNILATERAL", "ALTERNATING"]).nullable(),
  fatigueCost: z.number().int().min(1).max(5).nullable(),
  impact: z.enum(["LOW", "MEDIUM", "HIGH"]).nullable(),
  eccentricFocus: z.boolean(),
  muscles: z.array(z.object({ muscleId: z.string(), role: z.enum(["PRIMARY", "SECONDARY", "STABILIZER"]) })).max(20),
  equipment: z.array(z.object({ equipmentId: z.string(), required: z.boolean() })).max(10),
  tags: z.array(z.object({ tagId: z.string(), weight: z.number().int().min(1).max(3) })).max(25),
  cautions: z
    .array(
      z.object({
        region: z.enum([
          "NECK", "SHOULDER", "ARM", "CHEST", "UPPER_BACK", "LOWER_BACK", "CORE",
          "HIP", "GROIN", "THIGH_FRONT", "THIGH_BACK", "KNEE", "CALF", "ANKLE_FOOT",
        ]),
        condition: z.string().trim().min(2).max(120),
        severity: z.enum(["AVOID", "MODIFY", "WATCH"]),
        guidance: z.string().trim().max(300).nullable(),
      })
    )
    .max(10),
})

export type CurationUpdate = z.infer<typeof curationUpdateSchema>

export async function updateForCuration(id: string, input: CurationUpdate) {
  await requireCurator()
  const current = await prisma.exercise.findFirst({ where: { id, userId: null }, select: { id: true } })
  if (!current) return null
  const unique = <T, K>(items: T[], key: (item: T) => K) => [...new Map(items.map((i) => [key(i), i])).values()]

  await prisma.$transaction(async (tx) => {
    await tx.exercise.update({
      where: { id },
      data: {
        name: input.name,
        aliases: input.aliases,
        purpose: input.purpose,
        steps: input.steps,
        cues: input.cues,
        commonErrors: input.commonErrors,
        notes: input.notes,
        category: input.category,
        tracking: input.tracking,
        countsVolume: input.tracking === "REPS_LOAD",
        level: input.level,
        movementPattern: input.movementPattern,
        mechanic: input.mechanic,
        laterality: input.laterality,
        fatigueCost: input.fatigueCost,
        impact: input.impact,
        eccentricFocus: input.eccentricFocus,
      },
    })
    await tx.exerciseMuscle.deleteMany({ where: { exerciseId: id } })
    await tx.exerciseMuscle.createMany({
      data: unique(input.muscles, (m) => m.muscleId).map((m) => ({ exerciseId: id, ...m })),
    })
    await tx.exerciseEquipment.deleteMany({ where: { exerciseId: id } })
    await tx.exerciseEquipment.createMany({
      data: unique(input.equipment, (e) => e.equipmentId).map((e) => ({ exerciseId: id, ...e })),
    })
    await tx.exerciseTag.deleteMany({ where: { exerciseId: id } })
    await tx.exerciseTag.createMany({ data: unique(input.tags, (t) => t.tagId).map((t) => ({ exerciseId: id, ...t })) })
    await tx.exerciseCaution.deleteMany({ where: { exerciseId: id } })
    await tx.exerciseCaution.createMany({ data: input.cautions.map((c) => ({ exerciseId: id, ...c })) })
  })
  return { id }
}

export const curationStatusSchema = z.object({
  status: z.enum(["DRAFT", "IN_REVIEW", "APPROVED", "ARCHIVED"]),
})

/**
 * Muda o status. Aprovar registra quem e quando; voltar para rascunho ou
 * revisão limpa a aprovação. Exercício em uso em treinos pode ser arquivado:
 * ele some do catálogo, mas os treinos antigos continuam apontando para ele.
 */
export async function setCurationStatus(id: string, status: ExerciseStatus) {
  const curator = await requireCurator()
  const current = await prisma.exercise.findFirst({ where: { id, userId: null }, select: { id: true } })
  if (!current) return null
  const approved = status === "APPROVED"
  return prisma.exercise.update({
    where: { id },
    data: {
      status,
      ...(approved
        ? { reviewedAt: new Date(), reviewedById: curator.id }
        : status === "ARCHIVED"
          ? {}
          : { reviewedAt: null, reviewedById: null }),
    },
    select: { id: true, status: true },
  })
}

/** Próximo exercício da fila de revisão (para seguir depois de aprovar). */
export async function nextInReview(excludeId: string) {
  await requireCurator()
  const next = await prisma.exercise.findFirst({
    where: { userId: null, status: "IN_REVIEW", id: { not: excludeId } },
    orderBy: [{ updatedAt: "desc" }, { name: "asc" }],
    select: { id: true },
  })
  return next?.id ?? null
}
