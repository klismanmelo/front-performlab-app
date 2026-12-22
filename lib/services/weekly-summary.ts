import "server-only"

import { prisma } from "@/lib/db"
import { addDays, dateFromKey, dayKey, daysBetween, startOfDayInstant, weekdayShortOf, weekStartKey } from "@/lib/dates"
import { isRecoveryWorkout } from "@/lib/active-recovery"
import { loadSignals, SLEEP_DEBT_ALERT_MIN } from "@/lib/readiness"
import { matchWatchWorkouts } from "@/lib/watch-match"
import { buildWeekReport, type Contrast, type LiftFact, type WeekFacts } from "@/lib/weekly-summary"
import { activeRecoveryWeek } from "./active-recovery"
import { bestOneRepMaxByExercise, sessionLoad, sessionsBetween, sessionVolume } from "./analytics"
import { getCurrentAthlete } from "./athlete"
import { computeRecovery, healthBetween, POOR_SLEEP_MIN } from "./recovery"
import { getWaterToday } from "./water"
import { athleteMaxHr, importedLoads, weekDay } from "./week-days"
import { weightHistory } from "./weight"

/*
 * Resumos semanais: junta tudo o que o banco sabe de cada semana fechada
 * (segunda a domingo) e entrega para as regras de lib/weekly-summary.ts.
 *
 * Usa as mesmas contas do Painel (carga, prontidão, água, recuperação ativa),
 * com o domingo da semana no lugar de "hoje". Nada fica gravado: o resumo é
 * calculado na leitura, então um treino do Watch que chega depois entra nele.
 *
 * Só dados do app e do Apple Health. Os números do Strava ficam de fora,
 * porque a API não permite guardá-los por mais de 7 dias (ver strava-data.ts).
 */

/** Quantas semanas a galeria mostra. */
export const GALLERY_WEEKS = 12
/** Dias antes da semana usados nas médias (linha de base de 60 dias + folga). */
const CONTEXT_DAYS = 63
/** Histórico de cargas para decidir o que é recorde. */
const RECORD_DAYS = 365
/** Janela dos padrões pessoais (sono × VFC, jogo × FC de repouso). */
const PATTERN_DAYS = 56
const MIN_PATTERN_DAYS = 4
/** Dias de treino que mantêm a sequência de semanas. */
const STREAK_DAYS = 3
const ON_FOOT = ["Soccer", "Run", "TrailRun", "Walk", "Hike"]

const mean = (v: number[]) => (v.length ? v.reduce((a, x) => a + x, 0) / v.length : null)
const sum = (v: number[]) => v.reduce((a, x) => a + x, 0)
const healthKey = (r: { date: Date }) => r.date.toISOString().slice(0, 10)

/** Última semana que já terminou. */
export const lastClosedWeek = (today = dayKey()) => addDays(weekStartKey(today), -7)

/** Segunda-feira válida de uma semana já fechada, ou null. */
export function parseWeek(raw: string | string[] | undefined) {
  if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(raw))) return null
  return weekStartKey(raw) === raw && raw <= lastClosedWeek() ? raw : null
}

/** Tudo o que as semanas de `firstWeek` a `lastWeek` precisam, lido uma vez só. */
async function loadContext(firstWeek: string, lastWeek: string) {
  const athlete = await getCurrentAthlete()
  const from = addDays(firstWeek, -CONTEXT_DAYS)
  const end = addDays(lastWeek, 6)
  const to = startOfDayInstant(addDays(end, 1))
  const [sessions, health, workouts, checkIns, weights] = await Promise.all([
    sessionsBetween(athlete.id, startOfDayInstant(addDays(firstWeek, -RECORD_DAYS)), to),
    healthBetween(athlete.id, from, end),
    prisma.healthWorkout.findMany({
      where: { userId: athlete.id, start: { gte: startOfDayInstant(from), lt: to } },
      orderBy: { start: "asc" },
      select: {
        name: true, sportType: true, start: true, end: true, distanceKm: true,
        durationSec: true, avgHr: true, maxHr: true, activeKcal: true,
      },
    }),
    prisma.dailyCheckIn.findMany({
      where: { userId: athlete.id, date: { gte: dateFromKey(firstWeek), lte: dateFromKey(end) } },
    }),
    weightHistory(athlete.id, 365),
  ])

  const maxHr = athleteMaxHr(athlete)
  const completed = sessions.filter((s) => s.status === "COMPLETED")
  const loadItems = [...completed.filter((s) => s.kind !== "RECOVERY"), ...importedLoads(workouts, completed, maxHr)].map((s) => ({
    key: dayKey(s.date),
    kind: s.kind as string,
    durationMin: s.durationMin,
    load: sessionLoad(s),
  }))
  const loadByDay = new Map<string, number>()
  for (const i of loadItems) loadByDay.set(i.key, (loadByDay.get(i.key) ?? 0) + i.load)

  return { athlete, sessions, completed, health, workouts, checkIns, weights, maxHr, loadItems, loadByDay, from }
}

type Context = Awaited<ReturnType<typeof loadContext>>

async function weekFacts(c: Context, start: string): Promise<WeekFacts> {
  const end = addDays(start, 6)
  const prevStart = addDays(start, -7)
  const keys = Array.from({ length: 7 }, (_, i) => addDays(start, i))
  const inWeek = (key: string) => key >= start && key <= end
  const inPrev = (key: string) => key >= prevStart && key < start

  /* Só o que existia até o domingo: treino posterior não muda a semana. */
  const sessions = c.sessions.filter((s) => dayKey(s.date) >= c.from && dayKey(s.date) <= end)
  const completed = sessions.filter((s) => s.status === "COMPLETED")
  const workouts = c.workouts.filter((w) => dayKey(w.start) <= end)
  const health = c.health.filter((r) => healthKey(r) <= end)
  const items = c.loadItems.filter((i) => i.key <= end)
  const week = items.filter((i) => inWeek(i.key))
  const prev = items.filter((i) => inPrev(i.key))

  /* Carga */
  const loadOf = (from: string, to: string) => sum(items.filter((i) => i.key >= from && i.key <= to).map((i) => i.load))
  const acute = loadOf(start, end)
  const chronic = loadOf(addDays(end, -27), end) / 4
  const firstLoaded = items.filter((i) => i.load > 0).map((i) => i.key).sort()[0]
  const calibrating = !firstLoaded || firstLoaded > addDays(end, -21)
  const acwr = chronic > 0 ? acute / chronic : null
  const loadByDay = new Map([...c.loadByDay].filter(([k]) => k <= end))
  const signals = loadSignals(loadByDay, end)

  /* Prontidão de cada dia, com o que se sabia naquele dia */
  const checkIns = new Map(c.checkIns.map((r) => [healthKey(r), r]))
  const recoveryOf = (key: string) => computeRecovery(health.filter((r) => healthKey(r) <= key), checkIns.get(key) ?? null, key)
  const daily = keys.map(recoveryOf)
  const sunday = daily[6]

  /* Dias */
  const weekSessions = sessions.filter((s) => inWeek(dayKey(s.date)))
  const weekWorkouts = workouts.filter((w) => inWeek(dayKey(w.start)))
  const healthByDay = new Map(health.map((r) => [healthKey(r), r]))
  const days = keys.map((key, i) => {
    // `today` = dia seguinte ao domingo: todos os dias já passaram.
    const d = weekDay(key, addDays(end, 1), weekSessions, weekWorkouts)
    const load = (f: (kind: string) => boolean) => sum(week.filter((x) => x.key === key && f(x.kind)).map((x) => x.load))
    return {
      key,
      day: weekdayShortOf(key),
      gym: load((k) => k === "GYM"),
      football: load((k) => k === "FOOTBALL"),
      other: load((k) => k !== "GYM" && k !== "FOOTBALL"),
      title: d.title,
      done: d.done,
      missed: d.missed,
      sleepMin: healthByDay.get(key)?.sleepMinutes ?? null,
      // Só com sinal do corpo: um check-in sozinho não é comparável aos outros dias.
      readiness: daily[i].usesHealth ? daily[i].score : null,
    }
  })
  const trainingDaysIn = (from: string) => {
    const to = addDays(from, 6)
    return new Set(items.filter((i) => i.key >= from && i.key <= to).map((i) => i.key)).size
  }
  let streakWeeks = 0
  for (let w = start; w >= c.from && trainingDaysIn(w) >= STREAK_DAYS; w = addDays(w, -7)) streakWeeks++

  /* Treinos. A duração que o atleta não anotou vem do Watch. */
  const watch = matchWatchWorkouts(completed, workouts)
  const missingMinutes = (test: (key: string) => boolean, kind?: string) =>
    sum(
      completed
        .filter((s) => s.kind !== "RECOVERY" && s.durationMin === null && test(dayKey(s.date)) && (!kind || s.kind === kind))
        .map((s) => Math.round((watch.get(s.id)?.durationSec ?? 0) / 60))
    )
  const minutes = (list: typeof items) => sum(list.map((i) => i.durationMin ?? 0))
  const games = week.filter((i) => i.kind === "FOOTBALL")
  const volumeIn = (test: (key: string) => boolean) =>
    Math.round(sum(completed.filter((s) => s.kind === "GYM" && test(dayKey(s.date))).map(sessionVolume)))
  const moving = weekWorkouts.filter((w) => !isRecoveryWorkout(w, c.maxHr))

  /* Força: melhor marca da semana contra tudo de antes (recorde) e as 4 semanas anteriores (evolução) */
  const now = new Map<string, Omit<LiftFact, "before">>()
  const ever = new Map<string, number>()
  const recent = new Map<string, number>()
  for (const s of c.completed) {
    const k = dayKey(s.date)
    if (k > end) continue
    for (const [id, best] of bestOneRepMaxByExercise(s)) {
      if (k >= start) {
        if (best.e1rm > (now.get(id)?.e1rm ?? 0)) now.set(id, best)
      } else {
        ever.set(id, Math.max(ever.get(id) ?? 0, best.e1rm))
        if (k >= addDays(start, -28)) recent.set(id, Math.max(recent.get(id) ?? 0, best.e1rm))
      }
    }
  }
  const against = (before: Map<string, number>) =>
    [...now].flatMap(([id, v]) => (before.has(id) ? [{ ...v, before: before.get(id)! }] : []))
  const prs = against(ever)
    // Meio quilo de folga: arredondamento de 1RM estimado não é recorde.
    .filter((l) => l.e1rm - l.before >= 0.5)
    .sort((a, b) => b.e1rm / b.before - a.e1rm / a.before)
  const lifts = against(recent).sort((a, b) => b.e1rm - a.e1rm).slice(0, 4)

  /* Sono e corpo */
  const values = (test: (key: string) => boolean, pick: (r: (typeof health)[number]) => number | null) =>
    health.filter((r) => test(healthKey(r))).map(pick).filter((v): v is number => v !== null)
  const nights = values(inWeek, (r) => r.sleepMinutes)
  const roundOrNull = (v: number | null) => (v === null ? null : Math.round(v))
  const hrvOf = (r: (typeof health)[number]) => (sunday.hrv.source === "night" ? r.hrvNightMs : r.hrvMs)
  const status = sunday.hrv.status

  const water = await getWaterToday(
    c.athlete.id,
    end,
    health,
    sessions.filter((s) => s.status === "COMPLETED"),
    workouts
  )

  /* Recuperação ativa: a mesma meta do Painel, vista no domingo */
  const active = activeRecoveryWeek({
    today: end,
    health,
    sessions,
    workouts,
    maxHr: c.maxHr,
    loadByDay,
    trainingDayMean: signals.trainingDayMean,
    heavyYesterday: false,
    sleepDebt: sunday.sleep.debt7 >= SLEEP_DEBT_ALERT_MIN,
    poorNightsStreak: sunday.poorNightsStreak,
    acwr,
    acwrCalibrating: calibrating,
    hoursSinceFootball: null,
    dayLevel: null,
    gameToday: false,
  })

  const weights = c.weights.filter((w) => w.key <= end)
  const weightNow = weights.find((w) => w.key >= start)
  const weightBefore = weights.find((w) => w.key < start && w.key >= addDays(start, -14))

  return {
    start,
    end,
    firstName: c.athlete.name.split(" ")[0],
    days,
    load: {
      total: acute,
      prev: loadOf(prevStart, addDays(start, -1)),
      acwr,
      calibrating,
      chronic: Math.round(chronic),
      monotony: signals.week.monotony,
      weeks: Array.from({ length: 8 }, (_, i) => {
        const s = addDays(start, 7 * (i - 7))
        return { start: s, total: loadOf(s, addDays(s, 6)) }
      }),
    },
    training: {
      sessions: week.length,
      trainingDays: trainingDaysIn(start),
      missed: days.filter((d) => d.missed).length,
      hasPlan: weekSessions.some((s) => s.status === "PLANNED" || s.templateId !== null),
      minutes: minutes(week) + missingMinutes(inWeek),
      prevMinutes: minutes(prev) + missingMinutes(inPrev),
      games: games.length,
      gameMinutes: minutes(games) + missingMinutes(inWeek, "FOOTBALL"),
      volumeKg: volumeIn(inWeek),
      prevVolumeKg: volumeIn(inPrev),
      distanceKm: Math.round(sum(moving.filter((w) => ON_FOOT.includes(w.sportType)).map((w) => w.distanceKm ?? 0)) * 10) / 10,
      kcal: Math.round(sum(moving.map((w) => w.activeKcal ?? 0))),
      maxHr: moving.some((w) => w.maxHr) ? Math.round(Math.max(...moving.map((w) => w.maxHr ?? 0))) : null,
      streakWeeks,
    },
    prs,
    lifts,
    sleep: {
      nights: nights.length,
      avg: roundOrNull(mean(nights)),
      prevAvg: roundOrNull(mean(values(inPrev, (r) => r.sleepMinutes))),
      target: sunday.sleep.target,
      shortNights: nights.filter((n) => n < POOR_SLEEP_MIN).length,
    },
    body: {
      hrv: sunday.hrv.rolling ?? mean(values(inWeek, hrvOf)),
      hrvPrev: mean(values(inPrev, hrvOf)),
      hrvStatus: status === "low" || status === "normal" || status === "high" ? status : null,
      rhr: mean(values(inWeek, (r) => r.restingHr)),
      rhrPrev: mean(values(inPrev, (r) => r.restingHr)),
    },
    water: { logged: water.loggedDays, reached: water.daysOnGoal, avgMl: water.avg7 },
    recovery: { done: active.doneWeek, goal: active.goal },
    checkIns: keys.filter((k) => checkIns.has(k)).length,
    weight: weightNow ? { now: weightNow.weightKg, before: weightBefore?.weightKg ?? null } : null,
    patterns: patterns(health, items, end, sunday.sleep.target, hrvOf),
  }
}

/** Padrões do próprio atleta nas últimas 8 semanas (só com dias suficientes dos dois lados). */
function patterns(
  health: Context["health"],
  items: Context["loadItems"],
  end: string,
  sleepTarget: number,
  hrvOf: (r: Context["health"][number]) => number | null
): WeekFacts["patterns"] {
  const rows = health.filter((r) => healthKey(r) > addDays(end, -PATTERN_DAYS))
  // O dia do Saúde é o dia em que ele acordou: a noite do jogo cai no dia seguinte.
  const afterGame = new Set(items.filter((i) => i.kind === "FOOTBALL").map((i) => addDays(i.key, 1)))
  const contrast = (
    value: (r: Context["health"][number]) => number | null,
    group: (r: Context["health"][number]) => boolean | null
  ): Contrast | null => {
    const a: number[] = []
    const b: number[] = []
    for (const r of rows) {
      const v = value(r)
      const g = group(r)
      if (v !== null && g !== null) (g ? a : b).push(v)
    }
    if (a.length < MIN_PATTERN_DAYS || b.length < MIN_PATTERN_DAYS) return null
    return { a: mean(a)!, b: mean(b)!, nA: a.length, nB: b.length }
  }
  return {
    sleepHrv: contrast(hrvOf, (r) => (r.sleepMinutes === null ? null : r.sleepMinutes >= sleepTarget)),
    gameRhr: contrast((r) => r.restingHr, (r) => afterGame.has(healthKey(r))),
    gameSleep: contrast((r) => r.sleepMinutes, (r) => afterGame.has(healthKey(r))),
  }
}

/** A semana tem o que contar: treino ou noites medidas. */
const hasStory = (f: WeekFacts) => f.training.sessions > 0 || f.sleep.nights >= 3

/** Resumo de uma semana fechada, ou null se ela não tem dados. */
export async function getWeekSummary(start: string) {
  const facts = await weekFacts(await loadContext(start, start), start)
  return hasStory(facts) ? { facts, report: buildWeekReport(facts) } : null
}

export type WeekSummary = NonNullable<Awaited<ReturnType<typeof getWeekSummary>>>

/** Resumos das últimas semanas fechadas (mais nova primeiro) e o andamento da atual. */
export async function listWeekSummaries() {
  const today = dayKey()
  const last = lastClosedWeek(today)
  const starts = Array.from({ length: GALLERY_WEEKS }, (_, i) => addDays(last, -7 * i))
  const context = await loadContext(starts.at(-1)!, last)
  const all = await Promise.all(starts.map((s) => weekFacts(context, s)))
  return {
    weeks: all.filter(hasStory).map((facts) => ({ facts, report: buildWeekReport(facts) })),
    /** Dias até o resumo da semana atual abrir (segunda-feira). */
    daysToNext: daysBetween(today, addDays(weekStartKey(today), 7)),
  }
}
