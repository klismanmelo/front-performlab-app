import "server-only"

import type { SessionKind } from "@/generated/prisma/client"
import { prisma } from "@/lib/db"
import { addDays, dayKey, shortDateLabel, startOfDayInstant, timeLabel } from "@/lib/dates"
import { formatNumber } from "@/lib/format"
import type { HistoryOrigin } from "@/lib/history-origin"
import { setsLine } from "@/lib/session-format"
import { matchWatchWorkouts } from "@/lib/watch-match"
import { readWeather, sessionWindow } from "@/lib/weather"
import { sessionHighlight, sessionLoad } from "./analytics"
import { getCurrentAthlete } from "./athlete"
import { athleteMaxHr, estimateRpe, workoutKind, workoutLabel, workoutLoadKind } from "./week-days"

/*
 * Histórico: tudo o que foi feito, treino por treino, como está no banco.
 *
 * Junta duas fontes:
 * - sessões registradas no app (`training_sessions`, concluídas);
 * - treinos do Apple Watch importados do Saúde (`health_workouts`).
 *
 * Quando um treino do Watch é a mesma sessão registrada (lib/watch-match.ts),
 * aparece uma vez só, como sessão do app completada com os números do relógio.
 * Os outros treinos do Watch entram sozinhos, com RPE estimado pela FC.
 */


/** Filtro de tipo da tela: futebol, academia ou o resto. */
export type HistoryKindFilter = "futebol" | "academia" | "outros"
export type HistoryOriginFilter = "app" | "watch"

export type WatchNumbers = {
  distanceKm: number | null
  avgHr: number | null
  maxHr: number | null
  kcal: number | null
}

export type HistoryItem = {
  key: string
  href: string
  origin: HistoryOrigin
  kind: SessionKind
  title: string
  start: Date
  day: string
  time: string
  durationMin: number | null
  rpe: number | null
  /** RPE calculado pela FC (treino só do Watch, sem RPE anotado). */
  rpeEstimated: boolean
  load: number | null
  highlight: string | null
  watch: WatchNumbers | null
}

export type HistoryDay = {
  key: string
  label: string
  items: HistoryItem[]
  load: number
}

const workoutSelect = {
  id: true,
  name: true,
  sportType: true,
  start: true,
  end: true,
  durationSec: true,
  distanceKm: true,
  avgHr: true,
  maxHr: true,
  activeKcal: true,
} as const

type WorkoutRow = {
  id: string
  name: string
  sportType: string
  start: Date
  end: Date
  durationSec: number
  distanceKm: number | null
  avgHr: number | null
  maxHr: number | null
  activeKcal: number | null
}

const round = (v: number | null) => (v === null ? null : Math.round(v))

function watchNumbers(w: WorkoutRow): WatchNumbers {
  return {
    distanceKm: w.distanceKm,
    avgHr: round(w.avgHr),
    maxHr: round(w.maxHr),
    kcal: round(w.activeKcal),
  }
}

/** Tipo de sessão de um treino do Watch: futebol, academia (força, funcional), corrida... */
export function watchKind(w: { name: string; sportType: string }): SessionKind {
  const kind = workoutKind[w.sportType]
  if (kind) return kind as SessionKind
  return workoutLoadKind(w) === "GYM" ? "GYM" : "OTHER"
}

/** Nome do treino do Watch, sem a distância: "Futebol", "Funcional", "HIIT"... */
export function watchTitle(w: { name: string; sportType: string }) {
  return workoutLabel({ ...w, start: new Date(0), end: new Date(0), distanceKm: null })
}

function kindFilter(kind: SessionKind): HistoryKindFilter {
  return kind === "FOOTBALL" ? "futebol" : kind === "GYM" ? "academia" : "outros"
}

/**
 * Histórico dos últimos `days` dias, do mais novo para o mais antigo,
 * agrupado por dia. `origin` e `kind` filtram a lista.
 */
export async function getHistory(opts: { days: number; origin?: HistoryOriginFilter; kind?: HistoryKindFilter }) {
  const athlete = await getCurrentAthlete()
  const today = dayKey()
  const from = startOfDayInstant(addDays(today, -(opts.days - 1)))
  const to = startOfDayInstant(addDays(today, 1))

  const [sessions, workouts] = await Promise.all([
    prisma.trainingSession.findMany({
      where: { userId: athlete.id, status: "COMPLETED", date: { gte: from, lt: to } },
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
    }),
    prisma.healthWorkout.findMany({
      where: { userId: athlete.id, start: { gte: from, lt: to } },
      orderBy: { start: "asc" },
      select: workoutSelect,
    }),
  ])

  const matched = matchWatchWorkouts(sessions, workouts)
  const usedWorkouts = new Set(matched.values())
  const maxHr = athleteMaxHr(athlete)

  const items: HistoryItem[] = []
  for (const s of sessions) {
    const w = matched.get(s.id)
    const start = sessionWindow(s).start
    const durationMin = s.durationMin ?? (w ? Math.round(w.durationSec / 60) : null)
    items.push({
      key: `s:${s.id}`,
      href: `/historico/sessao?id=${s.id}`,
      origin: w ? "APP_WATCH" : "APP",
      kind: s.kind,
      title: s.title,
      start,
      day: dayKey(s.date),
      time: timeLabel(start),
      durationMin,
      rpe: s.rpe,
      rpeEstimated: false,
      load: s.rpe && durationMin ? sessionLoad({ durationMin, rpe: s.rpe }) : null,
      highlight: sessionHighlight(s) === "—" ? null : sessionHighlight(s),
      watch: w ? watchNumbers(w) : null,
    })
  }
  for (const w of workouts) {
    if (usedWorkouts.has(w)) continue
    const durationMin = Math.round(w.durationSec / 60)
    const rpe = estimateRpe(w.avgHr, maxHr)
    items.push({
      key: `w:${w.id}`,
      href: `/historico/watch?id=${w.id}`,
      origin: "WATCH",
      kind: watchKind(w),
      title: watchTitle(w),
      start: w.start,
      day: dayKey(w.start),
      time: timeLabel(w.start),
      durationMin,
      rpe,
      rpeEstimated: true,
      load: durationMin * rpe,
      highlight: w.name,
      watch: watchNumbers(w),
    })
  }

  const filtered = items
    .filter((i) => !opts.origin || (opts.origin === "watch" ? i.origin !== "APP" : i.origin !== "WATCH"))
    .filter((i) => !opts.kind || kindFilter(i.kind) === opts.kind)
    .sort((a, b) => b.start.getTime() - a.start.getTime())

  const days: HistoryDay[] = []
  for (const item of filtered) {
    let day = days.at(-1)
    if (!day || day.key !== item.day) {
      day = { key: item.day, label: shortDateLabel(item.day), items: [], load: 0 }
      days.push(day)
    }
    day.items.push(item)
    day.load += item.load ?? 0
  }

  return {
    days,
    total: filtered.length,
    counts: {
      app: items.filter((i) => i.origin !== "WATCH").length,
      watch: items.filter((i) => i.origin === "WATCH").length,
    },
  }
}

export type History = Awaited<ReturnType<typeof getHistory>>

/* ------------------------------- Detalhes ---------------------------------- */

/** FC minuto a minuto guardada no treino: [[segundos desde o início, bpm], ...]. */
export function readHrSeries(raw: unknown): { min: number; bpm: number }[] {
  if (!Array.isArray(raw)) return []
  const out: { min: number; bpm: number }[] = []
  for (const p of raw) {
    if (!Array.isArray(p)) continue
    const [sec, bpm] = p
    if (typeof sec === "number" && typeof bpm === "number") out.push({ min: Math.round(sec / 60), bpm: Math.round(bpm) })
  }
  return out
}

const fullWorkoutSelect = {
  ...workoutSelect,
  minHr: true,
  intensityMet: true,
  hrRecovery1Min: true,
  hrSeries: true,
  source: true,
} as const

type FullWorkout = WorkoutRow & {
  minHr: number | null
  intensityMet: number | null
  hrRecovery1Min: number | null
  hrSeries: unknown
  source: string | null
}

export type WatchDetail = {
  id: string
  name: string
  title: string
  kind: SessionKind
  sportType: string
  dayLabel: string
  startTime: string
  endTime: string
  durationMin: number
  distanceKm: number | null
  avgHr: number | null
  maxHr: number | null
  minHr: number | null
  kcal: number | null
  intensityMet: number | null
  hrRecovery1Min: number | null
  source: string | null
  hr: { min: number; bpm: number }[]
  /** RPE estimado pela FC e a carga que entra no Painel. */
  estimatedRpe: number
  estimatedLoad: number
}

function watchDetail(w: FullWorkout, maxHr: number): WatchDetail {
  const durationMin = Math.round(w.durationSec / 60)
  const rpe = estimateRpe(w.avgHr, maxHr)
  return {
    id: w.id,
    name: w.name,
    title: watchTitle(w),
    kind: watchKind(w),
    sportType: w.sportType,
    dayLabel: shortDateLabel(dayKey(w.start)),
    startTime: timeLabel(w.start),
    endTime: timeLabel(w.end),
    durationMin,
    distanceKm: w.distanceKm,
    avgHr: round(w.avgHr),
    maxHr: round(w.maxHr),
    minHr: round(w.minHr),
    kcal: round(w.activeKcal),
    intensityMet: w.intensityMet,
    hrRecovery1Min: round(w.hrRecovery1Min),
    source: w.source,
    hr: readHrSeries(w.hrSeries),
    estimatedRpe: rpe,
    estimatedLoad: durationMin * rpe,
  }
}

/** Sessões e treinos do Watch do mesmo dia, com a ligação entre eles. */
async function sameDay(userId: string, day: string) {
  const range = { gte: startOfDayInstant(day), lt: startOfDayInstant(addDays(day, 1)) }
  const [sessions, workouts] = await Promise.all([
    prisma.trainingSession.findMany({
      where: { userId, status: "COMPLETED", date: range },
      orderBy: { date: "asc" },
      select: { id: true, title: true, kind: true, date: true, startedAt: true, durationMin: true },
    }),
    prisma.healthWorkout.findMany({
      where: { userId, start: range },
      orderBy: { start: "asc" },
      select: fullWorkoutSelect,
    }),
  ])
  return { sessions, workouts, matched: matchWatchWorkouts(sessions, workouts) }
}

/** Sessão registrada no app, com exercícios, séries e o treino do Watch ligado. */
export async function getSessionDetail(id: string) {
  const athlete = await getCurrentAthlete()
  const s = await prisma.trainingSession.findFirst({
    where: { id, userId: athlete.id, status: "COMPLETED" },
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
  if (!s) return null

  const day = dayKey(s.date)
  const { matched } = await sameDay(athlete.id, day)
  const w = matched.get(s.id)
  const watch = w ? watchDetail(w, athleteMaxHr(athlete)) : null
  const win = sessionWindow(s)
  const durationMin = s.durationMin ?? watch?.durationMin ?? null

  return {
    id: s.id,
    code: `PA-${String(s.number).padStart(4, "0")}`,
    title: s.title,
    kind: s.kind,
    origin: (watch ? "APP_WATCH" : "APP") as HistoryOrigin,
    dayLabel: shortDateLabel(day),
    startTime: timeLabel(win.start),
    endTime: timeLabel(win.end),
    timed: Boolean(s.startedAt),
    durationMin,
    rpe: s.rpe,
    load: s.rpe && durationMin ? durationMin * s.rpe : null,
    energy: s.energy,
    soreness: s.soreness,
    equipment: s.equipment,
    notes: s.notes,
    weather: readWeather(s.weather),
    stravaActivityId: s.stravaActivityId,
    exercises: s.exercises
      .filter((e) => e.sets.length)
      .map((e) => ({
        id: e.id,
        name: e.exercise.name,
        sets: e.sets.length,
        line: setsLine(e.exercise.tracking, e.sets),
        volumeKg: e.exercise.countsVolume
          ? e.sets.reduce((a, set) => a + (set.reps ?? 0) * (set.loadKg ?? 0), 0)
          : 0,
      })),
    watch,
  }
}

export type SessionDetail = NonNullable<Awaited<ReturnType<typeof getSessionDetail>>>

/**
 * Treino do Apple Watch. Se ele é a mesma sessão de um registro do app,
 * `session` aponta para ela.
 */
export async function getWatchDetail(id: string) {
  const athlete = await getCurrentAthlete()
  const w = await prisma.healthWorkout.findFirst({ where: { id, userId: athlete.id }, select: { start: true } })
  if (!w) return null
  const { sessions, workouts, matched } = await sameDay(athlete.id, dayKey(w.start))
  const workout = workouts.find((x) => x.id === id)
  if (!workout) return null
  const sessionId = [...matched.entries()].find(([, x]) => x === workout)?.[0]
  const session = sessionId ? sessions.find((s) => s.id === sessionId) : undefined
  return {
    ...watchDetail(workout, athleteMaxHr(athlete)),
    session: session ? { id: session.id, title: session.title } : null,
  }
}

/** "1,1 km · FC 148/182 · 610 kcal" com o que o Watch gravou. */
export function watchSummary(w: WatchNumbers) {
  return [
    w.distanceKm && w.distanceKm >= 0.1 ? `${formatNumber(w.distanceKm, 1)} km` : null,
    w.avgHr ? `FC ${w.avgHr}${w.maxHr ? `/${w.maxHr}` : ""}` : null,
    w.kcal ? `${w.kcal} kcal` : null,
  ]
    .filter(Boolean)
    .join(" · ")
}
