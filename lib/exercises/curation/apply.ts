/**
 * Aplica os rascunhos de curadoria (lib/exercises/curation/drafts-*.ts) aos
 * exercícios importados do free-exercise-db: tradução, finalidade, técnica,
 * classificação, tags, cuidados e progressões. Cada exercício passa de DRAFT
 * para IN_REVIEW e fica esperando um curador aprovar na tela /curadoria.
 *
 * Nunca mexe em exercício que já saiu de DRAFT (em revisão, aprovado ou
 * arquivado), a não ser com `force`, que reaplica só nos que estão IN_REVIEW
 * e ainda não foram revisados.
 */
import type { PrismaClient } from "../../../generated/prisma/client"
import { loadTaxonomyIds } from "../catalog"
import { corePowerDrafts } from "./drafts-core-power"
import { lowerBodyDrafts } from "./drafts-lower"
import { mobilityDrafts } from "./drafts-mobility"
import { upperBodyDrafts } from "./drafts-upper"
import type { CurationDraft } from "./types"

export const curationDrafts: CurationDraft[] = [
  ...lowerBodyDrafts,
  ...upperBodyDrafts,
  ...corePowerDrafts,
  ...mobilityDrafts,
]

export type CurationReport = {
  total: number
  applied: number
  /** Já saíram de DRAFT: não foram tocados. */
  skipped: number
  /** Não existem no banco (rode `npm run exercises:import` antes). */
  missing: string[]
  relations: number
}

/** Confere slugs de tags/equipamentos e alvos de relações antes de gravar. */
export function validateDrafts(drafts: CurationDraft[], tagSlugs: Set<string>, equipmentSlugs: Set<string>) {
  const problems: string[] = []
  const ids = new Set<string>()
  for (const d of drafts) {
    if (ids.has(d.id)) problems.push(`${d.id}: repetido`)
    ids.add(d.id)
  }
  for (const d of drafts) {
    for (const t of d.tags) {
      const slug = t.split(":")[0]
      if (!tagSlugs.has(slug)) problems.push(`${d.id}: tag desconhecida "${slug}"`)
    }
    for (const e of d.equip ?? []) {
      if (!equipmentSlugs.has(e)) problems.push(`${d.id}: equipamento desconhecido "${e}"`)
    }
    for (const [, target] of d.rel ?? []) {
      if (!target.startsWith("slug:") && !ids.has(target)) problems.push(`${d.id}: relação com "${target}" fora da lista`)
    }
  }
  return problems
}

export async function applyCurationDrafts(
  db: PrismaClient,
  drafts: CurationDraft[] = curationDrafts,
  { force = false, dryRun = false }: { force?: boolean; dryRun?: boolean } = {}
): Promise<CurationReport> {
  const ids = await loadTaxonomyIds(db)
  const problems = validateDrafts(drafts, new Set(ids.tagBySlug.keys()), new Set(ids.equipmentBySlug.keys()))
  if (problems.length) throw new Error(`Rascunhos com problemas:\n- ${problems.join("\n- ")}`)

  const rows = await db.exercise.findMany({
    where: { source: "FREE_EXERCISE_DB", externalId: { in: drafts.map((d) => d.id) } },
    select: { id: true, externalId: true, status: true, reviewedAt: true },
  })
  const byExternalId = new Map(rows.map((r) => [r.externalId!, r]))
  const officialBySlug = new Map(
    (await db.exercise.findMany({ where: { userId: null, slug: { not: null } }, select: { id: true, slug: true } })).map(
      (e) => [e.slug!, e.id]
    )
  )

  const report: CurationReport = { total: drafts.length, applied: 0, skipped: 0, missing: [], relations: 0 }
  const applied: CurationDraft[] = []

  for (const d of drafts) {
    const row = byExternalId.get(d.id)
    if (!row) {
      report.missing.push(d.id)
      continue
    }
    const editable = row.status === "DRAFT" || (force && row.status === "IN_REVIEW" && !row.reviewedAt)
    if (!editable) {
      report.skipped++
      continue
    }
    applied.push(d)
    report.applied++
    if (dryRun) continue

    await db.$transaction(async (tx) => {
      await tx.exercise.update({
        where: { id: row.id },
        data: {
          name: d.name,
          aliases: d.aliases ?? [],
          purpose: d.purpose,
          steps: d.steps,
          cues: d.cues,
          commonErrors: d.errors,
          movementPattern: d.pattern,
          laterality: d.lat,
          fatigueCost: d.fatigue,
          impact: d.impact,
          eccentricFocus: d.ecc ?? false,
          ...(d.tracking ? { tracking: d.tracking, countsVolume: d.tracking === "REPS_LOAD" } : {}),
          status: "IN_REVIEW",
        },
      })
      await tx.exerciseTag.deleteMany({ where: { exerciseId: row.id } })
      await tx.exerciseTag.createMany({
        data: d.tags.map((t) => {
          const [slug, weight] = t.split(":")
          return { exerciseId: row.id, tagId: ids.tagBySlug.get(slug)!, weight: weight ? Number(weight) : 1 }
        }),
      })
      await tx.exerciseCaution.deleteMany({ where: { exerciseId: row.id } })
      if (d.cautions?.length) {
        await tx.exerciseCaution.createMany({
          data: d.cautions.map(([region, condition, severity, guidance]) => ({
            exerciseId: row.id,
            region,
            condition,
            severity,
            guidance,
          })),
        })
      }
      if (d.equip) {
        await tx.exerciseEquipment.deleteMany({ where: { exerciseId: row.id } })
        await tx.exerciseEquipment.createMany({
          data: d.equip.map((slug) => ({ exerciseId: row.id, equipmentId: ids.equipmentBySlug.get(slug)! })),
        })
      }
    })
  }

  // Relações por último, quando todos os exercícios da lista já existem.
  for (const d of applied) {
    const fromId = byExternalId.get(d.id)!.id
    const targets = (d.rel ?? [])
      .map(([kind, target]) => ({
        kind,
        toId: target.startsWith("slug:") ? officialBySlug.get(target.slice(5)) : byExternalId.get(target)?.id,
      }))
      .filter((r): r is { kind: (typeof r)["kind"]; toId: string } => Boolean(r.toId))
    report.relations += targets.length
    if (dryRun) continue
    await db.exerciseRelation.deleteMany({ where: { fromId } })
    if (targets.length) {
      await db.exerciseRelation.createMany({
        data: targets.map((r) => ({ fromId, toId: r.toId, kind: r.kind })),
        skipDuplicates: true,
      })
    }
  }

  return report
}
