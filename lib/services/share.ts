import { prisma } from "@/lib/db"
import { addDays, dayKey, shortDateLabel, startOfDayInstant } from "@/lib/dates"
import { estimateOneRepMax } from "@/lib/format"
import type { WorkoutSticker } from "@/lib/share/stickers"
import { readWeather } from "@/lib/weather"
import { matchWatchWorkouts } from "@/lib/watch-match"
import { getCurrentAthlete, getCurrentAthleteId } from "./athlete"
import { watchKind, watchTitle } from "./history"
import { athleteMaxHr, estimateRpe } from "./week-days"

/*
 * Dados do adesivo de um treino registrado (lib/share/stickers.ts desenha).
 *
 * Musculação: volume, séries, os exercícios principais com a melhor série e o
 * selo de PR quando o 1RM estimado passa o melhor de antes. Futebol: duração,
 * RPE e carga, mais distância e FC do treino de futebol do Apple Watch que
 * é o mesmo jogo, quando ele chegou (mesmo importado depois do registro).
 * Treino só do Apple Watch (sem sessão no app): duração, distância, FC,
 * calorias e o RPE estimado pela FC, como em Últimas sessões.
 */

const MAX_ROWS = 4

const exerciseInclude = {
  exercises: {
    orderBy: { order: "asc" },
    include: {
      exercise: { select: { id: true, name: true, tracking: true, countsVolume: true } },
      sets: { where: { isWarmup: false }, orderBy: { order: "asc" } },
    },
  },
} as const

function kg(n: number) {
  return `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg`
}

/** "4×5 · 100 kg", "3×12", "3×45 s"... a partir da melhor série. */
function setsDetail(
  tracking: string,
  sets: { reps: number | null; loadKg: number | null; durationSec: number | null; distanceM: number | null; heightCm: number | null }[]
) {
  const n = sets.length
  if (tracking === "REPS_LOAD") {
    const best = sets.reduce((a, s) => ((s.loadKg ?? 0) > (a.loadKg ?? 0) ? s : a), sets[0])
    return best.loadKg ? `${n}×${best.reps ?? "—"} · ${kg(best.loadKg)}` : `${n}×${best.reps ?? "—"}`
  }
  if (tracking === "TIME") {
    const sec = Math.max(...sets.map((s) => s.durationSec ?? 0))
    return sec >= 60 && sec % 60 === 0 ? `${n}×${sec / 60} min` : `${n}×${sec} s`
  }
  if (tracking === "DISTANCE") return `${n}×${Math.max(...sets.map((s) => s.distanceM ?? 0))} m`
  if (tracking === "REPS_HEIGHT") {
    const h = Math.max(...sets.map((s) => s.heightCm ?? 0))
    return `${n}×${Math.max(...sets.map((s) => s.reps ?? 0))}${h ? ` · ${h} cm` : ""}`
  }
  return `${n}×${Math.max(...sets.map((s) => s.reps ?? 0))}`
}

/**
 * `id` é de uma sessão do app ou de um treino do Apple Watch (os dois são
 * cuid, não colidem). Null quando não existe, não é do atleta ou a sessão
 * ainda não foi feita.
 */
export async function getWorkoutSticker(id: string): Promise<WorkoutSticker | null> {
  const userId = await getCurrentAthleteId()
  const s = await prisma.trainingSession.findFirst({
    where: { id, userId, status: "COMPLETED" },
    include: exerciseInclude,
  })
  if (!s) return getWatchSticker(id)

  const weather = readWeather(s.weather)
  const base = {
    kind: "workout" as const,
    title: s.title,
    durationMin: s.durationMin,
    rpe: s.rpe,
    apparentC: weather ? weather.apparentC : null,
    dateLabel: shortDateLabel(dayKey(s.date)),
  }

  if (s.kind === "FOOTBALL") {
    // Treino de futebol do Watch que é o mesmo jogo (lib/watch-match.ts).
    const day = dayKey(s.date)
    const range = { gte: startOfDayInstant(day), lt: startOfDayInstant(addDays(day, 1)) }
    const [sameDay, watch] = await Promise.all([
      prisma.trainingSession.findMany({
        where: { userId, status: "COMPLETED", date: range },
        select: { id: true, kind: true, date: true, startedAt: true, durationMin: true },
      }),
      prisma.healthWorkout.findMany({
        where: { userId, start: range },
        orderBy: { start: "asc" },
        select: { start: true, end: true, sportType: true, distanceKm: true, avgHr: true, maxHr: true, activeKcal: true },
      }),
    ])
    const match = matchWatchWorkouts(sameDay, watch).get(s.id)
    return {
      ...base,
      sport: "football",
      distanceKm: match?.distanceKm ?? null,
      avgHr: match?.avgHr != null ? Math.round(match.avgHr) : null,
      maxHr: match?.maxHr != null ? Math.round(match.maxHr) : null,
      kcal: match?.activeKcal != null ? Math.round(match.activeKcal) : null,
      volumeKg: 0,
      sets: 0,
      rows: [],
    }
  }

  // Melhor 1RM estimado de antes desta sessão, por exercício (para o selo de PR).
  const liftIds = s.exercises.filter((e) => e.exercise.tracking === "REPS_LOAD").map((e) => e.exercise.id)
  const previous = liftIds.length
    ? await prisma.exerciseSet.findMany({
        where: {
          isWarmup: false,
          reps: { gt: 0 },
          loadKg: { gt: 0 },
          sessionExercise: {
            exerciseId: { in: liftIds },
            session: { userId, status: "COMPLETED", date: { lt: s.date }, id: { not: s.id } },
          },
        },
        select: { reps: true, loadKg: true, sessionExercise: { select: { exerciseId: true } } },
      })
    : []
  const bestBefore = new Map<string, number>()
  for (const set of previous) {
    const e1rm = estimateOneRepMax(set.loadKg!, set.reps!)
    const id = set.sessionExercise.exerciseId
    if (e1rm > (bestBefore.get(id) ?? 0)) bestBefore.set(id, e1rm)
  }

  let volumeKg = 0
  let sets = 0
  const rows = s.exercises
    .filter((e) => e.sets.length)
    .map((e) => {
      sets += e.sets.length
      let best = 0
      let volume = 0
      for (const set of e.sets) {
        if (e.exercise.countsVolume) volume += (set.reps ?? 0) * (set.loadKg ?? 0)
        if (set.reps && set.loadKg) best = Math.max(best, estimateOneRepMax(set.loadKg, set.reps))
      }
      volumeKg += volume
      const before = bestBefore.get(e.exercise.id)
      return {
        name: e.exercise.name,
        detail: setsDetail(e.exercise.tracking, e.sets),
        // PR só quando já havia histórico do exercício (a primeira vez não conta).
        pr: e.exercise.tracking === "REPS_LOAD" && before !== undefined && best > before,
        volume,
        order: e.order,
      }
    })
  // Os PRs primeiro, depois os de maior volume; na ordem do treino.
  const top = rows
    .map((r, i) => ({ r, rank: (r.pr ? 1e9 : 0) + r.volume - i }))
    .sort((a, b) => b.rank - a.rank)
    .slice(0, MAX_ROWS)
    .map((x) => x.r)
    .sort((a, b) => a.order - b.order)
    .map(({ name, detail, pr }) => ({ name, detail, pr }))

  return {
    ...base,
    sport: "gym",
    volumeKg: Math.round(volumeKg),
    sets,
    rows: top,
    distanceKm: null,
    avgHr: null,
    maxHr: null,
    kcal: null,
  }
}

/** Adesivo de um treino do Apple Watch, com o que o relógio gravou. */
async function getWatchSticker(id: string): Promise<WorkoutSticker | null> {
  const athlete = await getCurrentAthlete()
  const w = await prisma.healthWorkout.findFirst({ where: { id, userId: athlete.id } })
  if (!w) return null
  const round = (n: number | null) => (n != null ? Math.round(n) : null)
  return {
    kind: "workout",
    sport: watchKind(w) === "FOOTBALL" ? "football" : "watch",
    title: watchTitle(w),
    durationMin: Math.round(w.durationSec / 60),
    rpe: estimateRpe(w.avgHr, athleteMaxHr(athlete)),
    apparentC: null,
    dateLabel: shortDateLabel(dayKey(w.start)),
    volumeKg: 0,
    sets: 0,
    rows: [],
    distanceKm: w.distanceKm && w.distanceKm >= 0.1 ? Math.round(w.distanceKm * 10) / 10 : null,
    avgHr: round(w.avgHr),
    maxHr: round(w.maxHr),
    kcal: round(w.activeKcal),
  }
}
