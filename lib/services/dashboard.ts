import { prisma } from "@/lib/db"
import {
  addDays,
  dayKey,
  greeting,
  longDateLabel,
  shortDateLabel,
  startOfDayInstant,
  weekStartKey,
  dayMonthLabel,
} from "@/lib/dates"
import { formatNumber } from "@/lib/format"
import {
  acwrInfo,
  activeTimeInfo,
  avgHrInfo,
  footballFieldInfo,
  footballWeekInfo,
  liftInfo,
  readinessInfo,
  relativeEffortInfo,
  volumeInfo,
  weekSessionsInfo,
  weightInfo,
} from "@/lib/metric-info"
import type { StatCardData } from "@/lib/types"
import { readWeather } from "@/lib/weather"
import {
  bestOneRepMaxByExercise,
  sessionHighlight,
  sessionLoad,
  sessionVolume,
  sessionsBetween,
} from "./analytics"
import { getAthleteById, getCurrentAthlete } from "./athlete"
import { BASELINE_DAYS, DAY_LEVELS, decideDay, loadSignals, SLEEP_DEBT_ALERT_MIN } from "@/lib/readiness"
import { computeRecovery, healthBetween } from "./recovery"
import { healthActivitiesBetween, mergeActivities } from "./health-workouts"
import { FOOTBALL_TYPES, getActivitiesBetween, getActivityStats, withStrava, type ActivityStats } from "./strava-data"
import { getWaterToday } from "./water"
import { activeRecoveryWeek } from "./active-recovery"
import { isRecoveryWorkout } from "@/lib/active-recovery"
import { watchKind, watchTitle } from "./history"
import type { HistoryOrigin } from "@/lib/history-origin"
import { getGameDay } from "./game-day"
import { weightHistory } from "./weight"
import { matchWatchWorkouts } from "@/lib/watch-match"
import { athleteMaxHr, estimateRpe, isLogged, weekDay, workoutLoadKind } from "./week-days"

const WEEKS_OF_LOAD = 8

/**
 * Tudo o que o Painel mostra, calculado a partir do banco. Sem `userId`, é o
 * atleta logado; o app do iPhone passa o dono do aparelho (lib/services/mobile.ts).
 */
export async function getDashboard(userId?: string) {
  const athlete = userId ? await getAthleteById(userId) : await getCurrentAthlete()
  const today = dayKey()
  const tomorrow = addDays(today, 1)
  const thisWeek = weekStartKey(today)
  const firstWeek = addDays(thisWeek, -7 * (WEEKS_OF_LOAD - 1))
  const from = startOfDayInstant(addDays(today, -35) < firstWeek ? addDays(today, -35) : firstWeek)
  const weekEnd = startOfDayInstant(addDays(thisWeek, 7))

  const [sessions, checkIn, weights, health, weekWorkouts] = await Promise.all([
    sessionsBetween(athlete.id, from, weekEnd),
    prisma.dailyCheckIn.findFirst({ where: { userId: athlete.id }, orderBy: { date: "desc" } }),
    weightHistory(athlete.id),
    healthBetween(athlete.id, addDays(today, -(BASELINE_DAYS + 1)), today),
    prisma.healthWorkout.findMany({
      where: { userId: athlete.id, start: { gte: from, lt: weekEnd } },
      orderBy: { start: "asc" },
      select: {
        id: true,
        name: true,
        sportType: true,
        start: true,
        end: true,
        distanceKm: true,
        durationSec: true,
        avgHr: true,
        maxHr: true,
        activeKcal: true,
      },
    }),
  ])

  const water = await getWaterToday(athlete.id, today, health, sessions, weekWorkouts)

  const keyOf = (d: Date) => dayKey(d)
  const completed = sessions.filter((s) => s.status === "COMPLETED")
  // Treino do Apple Watch que é a mesma sessão: completa FC, distância e kcal.
  const watchBySession = matchWatchWorkouts(completed, weekWorkouts)

  /*
   * Treinos do Apple Watch (Saúde) que não são uma sessão registrada no app.
   * Entram na carga como "sessões" com carga estimada pela FC (sem RPE).
   * Recuperação ativa (yoga, alongamento, caminhada leve...) fica fora da
   * carga: conta na meta de recuperação (lib/active-recovery.ts).
   */
  const maxHr = athleteMaxHr(athlete)
  const importedLoads = weekWorkouts
    .filter((w) => !isRecoveryWorkout(w, maxHr))
    .filter((w) => !isLogged(w, completed.filter((s) => keyOf(s.date) === keyOf(w.start))))
    .map((w) => ({
      date: w.start,
      kind: workoutLoadKind(w),
      durationMin: Math.round(w.durationSec / 60),
      rpe: estimateRpe(w.avgHr, maxHr),
    }))
  const loadItems = [...completed.filter((s) => s.kind !== "RECOVERY"), ...importedLoads]
  const inRange = (s: { date: Date }, fromKey: string, toKey: string) => {
    const k = keyOf(s.date)
    return k >= fromKey && k < toKey
  }

  /* Prontidão: Apple Health (VFC da noite, FC de repouso, sono) + check-in de hoje */
  const todayCheckIn = checkIn && checkIn.date.toISOString().slice(0, 10) === today ? checkIn : null
  const recovery = computeRecovery(health, todayCheckIn, today)

  /* Carga aguda (7 dias) : crônica (média semanal de 28 dias) */
  const acute = loadItems.filter((s) => inRange(s, addDays(today, -6), tomorrow)).reduce((a, s) => a + sessionLoad(s), 0)
  const chronic =
    loadItems.filter((s) => inRange(s, addDays(today, -27), tomorrow)).reduce((a, s) => a + sessionLoad(s), 0) / 4
  const ratio = chronic > 0 ? acute / chronic : null
  // A relação só faz sentido com ~4 semanas de histórico.
  const firstLoaded = loadItems
    .filter((s) => sessionLoad(s) > 0)
    .sort((a, b) => a.date.getTime() - b.date.getTime())[0]
  const calibrating = !firstLoaded || dayKey(firstLoaded.date) > addDays(today, -21)
  const loadRatio = {
    value: ratio === null ? "—" : formatNumber(ratio, 2),
    zone:
      ratio === null
        ? "Registre treinos ou importe do Apple Health"
        : calibrating
          ? "Calibrando: precisa de ~4 semanas de treinos"
          : ratio < 0.8
          ? "Abaixo do ideal (0,8–1,3)"
          : ratio <= 1.3
            ? "Zona ideal (0,8–1,3)"
            : ratio <= 1.5
              ? "Atenção: carga subindo rápido"
              : "Risco alto: reduza a carga",
    tone: ratio === null || calibrating ? "muted" : ratio >= 0.8 && ratio <= 1.3 ? "success" : "warning",
    info: acwrInfo(ratio, acute, chronic, calibrating),
    ratio,
    acute: Math.round(acute),
    chronic: Math.round(chronic),
    calibrating,
  } as const

  /* Veredito do dia: Prontidão + carga (lib/readiness.ts) */
  const loadByDay = new Map<string, number>()
  for (const s of loadItems) loadByDay.set(keyOf(s.date), (loadByDay.get(keyOf(s.date)) ?? 0) + sessionLoad(s))
  const load = loadSignals(loadByDay, today)
  const footballEnds = [
    ...completed.filter((s) => s.kind === "FOOTBALL").map((s) => s.date),
    ...weekWorkouts.filter((w) => workoutLoadKind(w) === "FOOTBALL").map((w) => w.end),
  ]
  const lastFootball = footballEnds.filter((d) => d.getTime() <= Date.now()).sort((a, b) => b.getTime() - a.getTime())[0]
  const day = decideDay({
    score: recovery.score,
    hrv: recovery.hrv,
    rhr: recovery.rhr,
    sleep: recovery.sleep,
    poorNightsStreak: recovery.poorNightsStreak,
    energy: todayCheckIn?.energy ?? null,
    soreness: todayCheckIn?.soreness ?? null,
    acwr: ratio,
    acwrCalibrating: calibrating,
    load,
    hoursSinceFootball: lastFootball ? (Date.now() - lastFootball.getTime()) / 3_600_000 : null,
  })
  const readiness = {
    score: recovery.score,
    level: day.level,
    headline: day.level === null ? "Faça o check-in de hoje" : DAY_LEVELS[day.level].label,
    reasons: day.reasons,
    confidence: recovery.confidence,
    details: recovery.details.length
      ? recovery.details
      : ["Dor muscular e disposição em 30 segundos na aba Atleta"],
    needsCheckIn: !todayCheckIn,
    info: readinessInfo(recovery.score, day.level, day.reasons, recovery.confidence, recovery.details),
  }

  /* Jogo marcado ("Tenho jogo"): veredito em 5 níveis e plano de água */
  const todaySleep = recovery.lastNight?.key === today ? recovery.lastNight : null
  const game = await getGameDay(athlete.id, today, {
    readiness: recovery.score,
    hasCheckInToday: !!todayCheckIn,
    soreness: todayCheckIn?.soreness ?? null,
    sleepMin: todaySleep?.sleepMinutes ?? null,
    sleepEfficiency: todaySleep?.efficiency ?? null,
    sleepAvg7: recovery.averages.sleep7,
    poorNightsStreak: recovery.poorNightsStreak,
    rhrDelta: recovery.today.rhrDelta,
    acwr: ratio,
    acwrCalibrating: calibrating,
    footballEnds,
    weightKg: weights[0]?.weightKg ?? null,
    maxApparentC: water.weatherToday?.maxApparentC ?? null,
  })

  /* Recuperação ativa: meta semanal que sobe com o desgaste (lib/active-recovery.ts) */
  const activeRecovery = activeRecoveryWeek({
    today,
    health,
    sessions,
    workouts: weekWorkouts,
    maxHr,
    loadByDay,
    trainingDayMean: load.trainingDayMean,
    heavyYesterday: load.heavyYesterday,
    sleepDebt: recovery.sleep.debt7 >= SLEEP_DEBT_ALERT_MIN,
    poorNightsStreak: recovery.poorNightsStreak,
    acwr: ratio,
    acwrCalibrating: calibrating,
    hoursSinceFootball: lastFootball ? (Date.now() - lastFootball.getTime()) / 3_600_000 : null,
    dayLevel: day.level,
    gameToday: !!game && game.isToday && !game.registered && !game.finished,
  })

  /* Esta semana: o que foi feito em cada dia, planejado ou não */
  const week = sessions.filter((s) => inRange(s, thisWeek, addDays(thisWeek, 7)))
  const weekPlan = Array.from({ length: 7 }, (_, i) =>
    ({
      ...weekDay(addDays(thisWeek, i), today, week, weekWorkouts.filter((w) => keyOf(w.start) >= thisWeek)),
      waterReached: water.weekReached[addDays(thisWeek, i)] ?? false,
    })
  )
  const weekWaterDays = Object.values(water.weekReached).filter(Boolean).length
  // Um dia conta como feito quando teve treino, mesmo que diferente do plano.
  const doneDays = weekPlan.filter((d) => d.done).length
  const plannedDays = weekPlan.filter((d) => d.done || d.planned).length
  const weekSessions = { done: doneDays, planned: plannedDays, info: weekSessionsInfo(doneDays, plannedDays) }

  /* Cartões de números */
  const last7 = completed.filter((s) => inRange(s, addDays(today, -6), tomorrow))
  const prev7 = completed.filter((s) => inRange(s, addDays(today, -13), addDays(today, -6)))
  const volume = last7.filter((s) => s.kind === "GYM").reduce((a, s) => a + sessionVolume(s), 0)
  const prevVolume = prev7.filter((s) => s.kind === "GYM").reduce((a, s) => a + sessionVolume(s), 0)
  const volumeChange = prevVolume ? ((volume - prevVolume) / prevVolume) * 100 : null
  // Jogos: registrados no app + futebol gravado no Watch que não é um deles.
  const games = [
    ...last7.filter((s) => s.kind === "FOOTBALL"),
    ...importedLoads.filter((s) => s.kind === "FOOTBALL" && inRange(s, addDays(today, -6), tomorrow)),
  ]

  // Peso: o mais recente entre o check-in e o Apple Health.
  const latestWeight = weights[0]
  const weightFourWeeksAgo = weights.find((w) => w.key <= addDays(latestWeight?.key ?? today, -28))

  const lift = mainLift(completed, today)
  const weightHint = !latestWeight
    ? "Registre no check-in ou no Apple Health"
    : weightFourWeeksAgo
      ? `${formatSigned(latestWeight.weightKg - weightFourWeeksAgo.weightKg)} kg em 4 semanas`
      : `Em ${dayMonthLabel(latestWeight.key)}${latestWeight.source === "apple-health" ? " · Apple Health" : ""}`

  const stats: StatCardData[] = [
    {
      label: "Volume academia (7d)",
      value: formatNumber(volume, 0),
      unit: "kg",
      hint:
        volumeChange === null
          ? "Reps × carga das séries feitas"
          : `${formatNumber(Math.abs(volumeChange), 0)}% vs semana anterior`,
      trend: volumeChange === null ? undefined : volumeChange > 0 ? "up" : volumeChange < 0 ? "down" : "flat",
      info: volumeInfo(volume, volumeChange),
    },
    {
      label: "Futebol (7d)",
      value: String(games.length),
      unit: games.length === 1 ? "jogo" : "jogos",
      hint: games.length ? `${games.reduce((a, s) => a + (s.durationMin ?? 0), 0)} min em campo` : "Nenhum registrado",
      info: footballWeekInfo(games.length, games.reduce((a, s) => a + (s.durationMin ?? 0), 0)),
    },
    {
      label: "Peso em jejum",
      value: latestWeight ? formatNumber(latestWeight.weightKg, 1) : "—",
      unit: latestWeight ? "kg" : undefined,
      hint: weightHint,
      info: weightInfo(
        latestWeight ? `${formatNumber(latestWeight.weightKg, 1)} kg · ${weightHint}.` : "Sem peso registrado ainda."
      ),
    },
    lift
      ? {
          label: `${lift.name} (1RM est.)`,
          value: formatNumber(lift.current, 0),
          unit: "kg",
          hint: lift.change === null ? "Primeiras semanas de registro" : `${formatSigned(lift.change, 0)} kg em 4 semanas`,
          trend: lift.change === null ? undefined : lift.change > 0 ? "up" : lift.change < 0 ? "down" : "flat",
          info: liftInfo(lift.name, lift.current, lift.change),
        }
      : { label: "Força (1RM est.)", value: "—", hint: "Registre séries com carga", info: liftInfo(null, null, null) },
  ]

  /* Gráfico de carga semanal */
  const weeklyLoad = Array.from({ length: WEEKS_OF_LOAD }, (_, i) => {
    const start = addDays(firstWeek, i * 7)
    const items = loadItems.filter((s) => inRange(s, start, addDays(start, 7)))
    return {
      week: i === WEEKS_OF_LOAD - 1 ? "Atual" : `S-${WEEKS_OF_LOAD - 1 - i}`,
      academia: items.filter((s) => s.kind === "GYM").reduce((a, s) => a + sessionLoad(s), 0),
      futebol: items.filter((s) => s.kind === "FOOTBALL").reduce((a, s) => a + sessionLoad(s), 0),
      outros: items.filter((s) => s.kind !== "GYM" && s.kind !== "FOOTBALL").reduce((a, s) => a + sessionLoad(s), 0),
    }
  })

  /*
   * Últimas sessões: as registradas no app e os treinos do Apple Watch que não
   * são nenhuma delas (ex.: um futebol gravado só no relógio), com a origem.
   */
  const usedWatch = new Set(watchBySession.values())
  const appRecent = completed.map((s) => {
    const w = watchBySession.get(s.id)
    return {
      id: s.id,
      href: `/historico/sessao?id=${s.id}`,
      origin: (w ? "APP_WATCH" : "APP") as HistoryOrigin,
      sortAt: s.date.getTime(),
      date: shortDateLabel(keyOf(s.date)),
      title: s.title,
      kind: s.kind as string,
      // A duração anotada vale; sem ela, a do Watch.
      durationMin: s.durationMin ?? watchMinutes(w),
      rpe: s.rpe as number | null,
      rpeEstimated: false,
      highlight: sessionHighlight(s),
      stravaActivityId: s.stravaActivityId,
      weather: readWeather(s.weather),
      watch: watchLine(w),
    }
  })
  const watchRecent = weekWorkouts
    .filter((w) => !usedWatch.has(w) && w.start.getTime() <= Date.now())
    .map((w) => ({
      id: w.id,
      href: `/historico/watch?id=${w.id}`,
      origin: "WATCH" as HistoryOrigin,
      sortAt: w.end.getTime(),
      date: shortDateLabel(keyOf(w.start)),
      title: watchTitle(w),
      kind: watchKind(w) as string,
      durationMin: watchMinutes(w),
      rpe: estimateRpe(w.avgHr, maxHr) as number | null,
      rpeEstimated: true,
      highlight: w.name,
      stravaActivityId: null as string | null,
      weather: null,
      watch: watchLine(w),
    }))
  const recentSessions = [...appRecent, ...watchRecent].sort((a, b) => b.sortAt - a.sortAt).slice(0, 5)

  return {
    header: {
      dateLabel: longDateLabel(today),
      greeting: `${greeting()}, ${athlete.name.split(" ")[0]}`,
    },
    readiness,
    recovery,
    loadRatio,
    load,
    weekSessions,
    weekPlan,
    weekWaterDays,
    stats,
    weeklyLoad,
    recentSessions,
    water,
    activeRecovery,
    game,
  }
}

export type Dashboard = Awaited<ReturnType<typeof getDashboard>>

type WatchNumbers = {
  durationSec: number
  sportType: string
  distanceKm: number | null
  avgHr: number | null
  maxHr: number | null
  activeKcal: number | null
}

/** "Apple Watch · 3,2 km · FC 148/182 · 610 kcal" (só o que veio do relógio), ou null. */
function watchMinutes(w: WatchNumbers | undefined) {
  return w ? Math.round(w.durationSec / 60) : null
}

function watchLine(w: WatchNumbers | undefined) {
  if (!w) return null
  const parts = [
    w.distanceKm && FOOTBALL_TYPES.includes(w.sportType) ? `${formatNumber(w.distanceKm, 1)} km` : null,
    w.avgHr ? `FC ${Math.round(w.avgHr)}${w.maxHr ? `/${Math.round(w.maxHr)}` : ""}` : null,
    w.activeKcal ? `${Math.round(w.activeKcal)} kcal` : null,
  ].filter(Boolean)
  return parts.length ? `Apple Watch · ${parts.join(" · ")}` : null
}

function formatSigned(n: number, decimals = 1) {
  const s = formatNumber(Math.abs(n), decimals)
  return n > 0 ? `+${s}` : n < 0 ? `−${s}` : s
}

/** Exercício principal: o de maior 1RM estimado nas últimas 4 semanas. */
function mainLift(completed: Parameters<typeof bestOneRepMaxByExercise>[0][], today: string) {
  const recent = new Map<string, { name: string; e1rm: number }>()
  const older = new Map<string, number>()
  for (const s of completed) {
    const k = dayKey(s.date)
    for (const [id, best] of bestOneRepMaxByExercise(s)) {
      if (k > addDays(today, -28)) {
        const cur = recent.get(id)
        if (!cur || best.e1rm > cur.e1rm) recent.set(id, { name: best.name, e1rm: best.e1rm })
      } else {
        older.set(id, Math.max(older.get(id) ?? 0, best.e1rm))
      }
    }
  }
  let top: { id: string; name: string; e1rm: number } | null = null
  for (const [id, v] of recent) if (!top || v.e1rm > top.e1rm) top = { id, ...v }
  if (!top) return null
  const before = older.get(top.id)
  return { name: top.name, current: top.e1rm, change: before ? top.e1rm - before : null }
}

/* ------------------------------ Dados do Strava ----------------------------- */

/**
 * Parte do Painel que vem das atividades: resumo dos últimos 7 dias (comparado
 * aos 7 anteriores) e os números das atividades ligadas às últimas sessões.
 * Junta o Strava (cache de 7 dias) com os treinos do Apple Watch que não estão
 * no Strava, e nunca derruba a tela se o Strava falhar.
 */
export async function getDashboardStrava(linkedActivityIds: string[]) {
  const athlete = await getCurrentAthlete()
  const now = Date.now()
  const day = 24 * 3600_000
  const [health, result] = await Promise.all([
    healthActivitiesBetween(athlete.id, new Date(now - 14 * day), new Date(now)),
    withStrava(async () => {
      const [activities, linked] = await Promise.all([
        getActivitiesBetween(new Date(now - 14 * day), new Date(now)),
        getActivityStats(linkedActivityIds),
      ])
      return { activities, linked }
    }),
  ])
  // Sem Strava, os treinos do Apple Watch sozinhos já preenchem os números.
  if (result.status !== "ok" && !health.length) return result
  const strava = result.status === "ok" ? result.data : { activities: [], linked: new Map<string, ActivityStats>() }
  const activities = mergeActivities(strava.activities, health)
  const linked = strava.linked
  const last7 = activities.filter((a) => Date.parse(a.start) >= now - 7 * day)
  const prev7 = activities.filter((a) => Date.parse(a.start) < now - 7 * day)

  const sum = (items: ActivityStats[], f: (a: ActivityStats) => number | null) =>
    items.reduce((acc, a) => acc + (f(a) ?? 0), 0)
  const minutes = sum(last7, (a) => a.movingMin)
  const withHr = last7.filter((a) => a.avgHr)
  const hrMinutes = sum(withHr, (a) => a.movingMin)
  const avgHr = hrMinutes ? Math.round(sum(withHr, (a) => (a.avgHr ?? 0) * a.movingMin) / hrMinutes) : null
  const effort = sum(last7, (a) => a.relativeEffort)
  const prevEffort = sum(prev7, (a) => a.relativeEffort)
  const football = last7.filter((a) => FOOTBALL_TYPES.includes(a.sportType))
  // Jogos em que o GPS gravou o bastante para contar sprints e arrancadas.
  const measured = football.filter((a) => a.sprints !== null)
  const effortChange = prevEffort ? ((effort - prevEffort) / prevEffort) * 100 : null
  const hasEffort = last7.some((a) => a.relativeEffort !== null)

  const stats: StatCardData[] = [
    {
      label: "Tempo em atividade (7d)",
      value: formatDuration(minutes),
      hint: `${last7.length} ${last7.length === 1 ? "atividade" : "atividades"}`,
      info: activeTimeInfo(formatDuration(minutes), last7.length),
    },
    {
      label: "Esforço relativo (7d)",
      // O esforço relativo é do Strava pago: sem assinatura ele vem vazio.
      value: hasEffort ? formatNumber(effort, 0) : "—",
      hint: !hasEffort
        ? "O Strava não enviou esforço relativo"
        : effortChange === null
          ? "Soma do esforço relativo do Strava"
          : `${formatSigned(effortChange, 0)}% vs 7 dias anteriores`,
      info: relativeEffortInfo(hasEffort ? effort : null, hasEffort ? effortChange : null),
    },
    {
      label: "FC média (7d)",
      value: avgHr ? String(avgHr) : "—",
      unit: avgHr ? "bpm" : undefined,
      hint: avgHr ? `Máx. ${Math.max(...withHr.map((a) => a.maxHr ?? 0))} bpm` : "Sem frequência cardíaca",
      info: avgHrInfo(avgHr, withHr.length ? Math.max(...withHr.map((a) => a.maxHr ?? 0)) || null : null),
    },
    {
      label: "Futebol em campo (7d)",
      value: formatNumber(sum(football, (a) => a.distanceKm), 1),
      unit: "km",
      hint: football.length
        ? `${football.length} ${football.length === 1 ? "jogo" : "jogos"} · ${
            measured.length
              ? `${sum(measured, (a) => a.sprints)} sprints · ${sum(measured, (a) => a.accelerations)} arrancadas`
              : football.some((a) => a.gpsOk === false)
                ? "sem sprints: GPS falhou"
                : "sem dados de velocidade"
          }`
        : "Nenhum jogo",
      info: footballFieldInfo({
        km: sum(football, (a) => a.distanceKm),
        games: football.length,
        measured: measured.length,
        poorGps: football.filter((a) => a.gpsOk === false).length,
        sprints: sum(measured, (a) => a.sprints),
        accelerations: sum(measured, (a) => a.accelerations),
        sprintKmh: measured.map((a) => a.sprintKmh).filter((v): v is number => v !== null),
      }),
    },
  ]

  /** Linha curta com os números do Strava para cada sessão ligada. */
  const lines: Record<string, string> = {}
  for (const [id, a] of linked) lines[id] = stravaLine(a)
  return { status: "ok" as const, data: { stats, lines } }
}

export type DashboardStrava = Awaited<ReturnType<typeof getDashboardStrava>>

function stravaLine(a: ActivityStats) {
  const parts = [
    a.distanceKm && FOOTBALL_TYPES.includes(a.sportType) ? `${formatNumber(a.distanceKm, 1)} km` : null,
    FOOTBALL_TYPES.includes(a.sportType) ? effortText(a) : null,
    a.avgHr ? `FC ${a.avgHr}${a.maxHr ? `/${a.maxHr}` : ""}` : null,
    a.relativeEffort ? `esforço ${a.relativeEffort}` : null,
  ].filter(Boolean)
  return parts.join(" · ")
}

/** Sprints e arrancadas de um jogo, ou o aviso de que o GPS não gravou o bastante. */
function effortText(a: ActivityStats) {
  if (a.gpsOk === false) return "GPS falhou: sem sprints"
  if (a.sprints === null) return null
  const limit = a.sprintKmh ? ` (≥ ${formatNumber(a.sprintKmh, 0)} km/h)` : ""
  return `${a.sprints} sprints${limit}${a.accelerations !== null ? ` · ${a.accelerations} arrancadas` : ""}`
}

function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h ? `${h}h${String(m).padStart(2, "0")}` : `${m} min`
}

/* --------------------------- Recuperação ativa ---------------------------- */

/** Recuperação ativa da semana como o navegador e o iPhone recebem. Sem `userId`, o atleta logado. */
export async function getActiveRecoverySummary(userId?: string) {
  const { activeRecovery: a } = await getDashboard(userId)
  return toClientActiveRecovery(a)
}

export function toClientActiveRecovery(a: Dashboard["activeRecovery"]) {
  return {
    doneMin: a.doneWeek,
    goalMin: a.goal,
    missingMin: a.missing,
    reached: a.reached,
    reason: a.reason,
    suggestion: a.suggestion,
    todayItems: a.todayItems,
    days: a.days.map((d) => ({ date: d.key, day: d.day, min: d.min })),
  }
}

export type ClientActiveRecovery = ReturnType<typeof toClientActiveRecovery>
