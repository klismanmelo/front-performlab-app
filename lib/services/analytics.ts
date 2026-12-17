import { prisma } from "@/lib/db"
import { estimateOneRepMax } from "@/lib/format"
import { setsLine } from "@/lib/session-format"

/** Sessões no intervalo [from, to), com exercícios e séries. */
export async function sessionsBetween(userId: string, from: Date, to: Date) {
  return prisma.trainingSession.findMany({
    where: { userId, date: { gte: from, lt: to } },
    orderBy: { date: "asc" },
    include: {
      exercises: {
        orderBy: { order: "asc" },
        include: {
          exercise: { select: { id: true, name: true, tracking: true, countsVolume: true } },
          sets: { where: { isWarmup: false }, orderBy: { order: "asc" } },
        },
      },
    },
  })
}

export type SessionWithSets = Awaited<ReturnType<typeof sessionsBetween>>[number]

/** Carga interna da sessão: duração (min) × RPE. */
export function sessionLoad(s: { durationMin: number | null; rpe: number | null }) {
  return (s.durationMin ?? 0) * (s.rpe ?? 0)
}

/** Volume (reps × kg) das séries que contam volume. */
export function sessionVolume(s: SessionWithSets) {
  let volume = 0
  for (const item of s.exercises) {
    if (!item.exercise.countsVolume) continue
    for (const set of item.sets) volume += (set.reps ?? 0) * (set.loadKg ?? 0)
  }
  return volume
}

/** Melhor 1RM estimado de cada exercício na sessão (só reps + carga). */
export function bestOneRepMaxByExercise(s: SessionWithSets) {
  const best = new Map<string, { name: string; e1rm: number; loadKg: number; reps: number }>()
  for (const item of s.exercises) {
    if (item.exercise.tracking !== "REPS_LOAD") continue
    for (const set of item.sets) {
      if (!set.reps || !set.loadKg) continue
      const e1rm = estimateOneRepMax(set.loadKg, set.reps)
      const current = best.get(item.exercise.id)
      if (!current || e1rm > current.e1rm)
        best.set(item.exercise.id, { name: item.exercise.name, e1rm, loadKg: set.loadKg, reps: set.reps })
    }
  }
  return best
}

/** Resumo de uma linha para a lista de sessões. */
export function sessionHighlight(s: SessionWithSets) {
  if (s.kind === "FOOTBALL") return s.notes?.split("\n")[0] || (s.stravaActivityId ? "Jogo" : "Ligue ao Strava para ver distância e sprints")
  let top: { name: string; sets: number; reps: number; load: number; item: SessionWithSets["exercises"][number] } | null = null
  for (const item of s.exercises) {
    for (const set of item.sets) {
      const load = set.loadKg ?? 0
      if (!top || load > top.load)
        top = { name: item.exercise.name, sets: item.sets.length, reps: set.reps ?? 0, load, item }
    }
  }
  if (!top) return s.notes?.split("\n")[0] || "—"
  // Tempo e distância não têm repetições: "Pular corda 3x120s E/D", não "3×0".
  const tracking = top.item.exercise.tracking
  if (tracking === "TIME" || tracking === "DISTANCE") return `${top.name} ${setsLine(tracking, top.item.sets)}`
  const load = top.load ? ` · ${top.load.toLocaleString("pt-BR")} kg` : ""
  return `${top.name} ${top.sets}×${top.reps}${load}`
}
