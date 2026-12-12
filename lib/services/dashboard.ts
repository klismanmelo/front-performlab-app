import { prisma } from "@/lib/db"
import {
  addDays,
  dayKey,
  greeting,
  longDateLabel,
  shortDateLabel,
  startOfDayInstant,
  weekStartKey,
  weekdayShortOf,
  dayMonthLabel,
} from "@/lib/dates"
import { formatNumber, formatSleep } from "@/lib/format"
import type { StatCardData } from "@/lib/types"
import {
  bestOneRepMaxByExercise,
  sessionHighlight,
  sessionLoad,
  sessionVolume,
  sessionsBetween,
} from "./analytics"
import { getCurrentAthlete } from "./athlete"
import { readinessHeadline, readinessScore } from "./check-ins"

const WEEKS_OF_LOAD = 8

/** Tudo o que o Painel mostra, calculado a partir do banco. */
export async function getDashboard() {
  const athlete = await getCurrentAthlete()
  const today = dayKey()
  const tomorrow = addDays(today, 1)
  const thisWeek = weekStartKey(today)
  const firstWeek = addDays(thisWeek, -7 * (WEEKS_OF_LOAD - 1))
  const from = startOfDayInstant(addDays(today, -35) < firstWeek ? addDays(today, -35) : firstWeek)
  const weekEnd = startOfDayInstant(addDays(thisWeek, 7))

  const [sessions, checkIn, weights] = await Promise.all([
    sessionsBetween(athlete.id, from, weekEnd),
    prisma.dailyCheckIn.findFirst({ where: { userId: athlete.id }, orderBy: { date: "desc" } }),
    prisma.dailyCheckIn.findMany({
      where: { userId: athlete.id, weightKg: { not: null } },
      orderBy: { date: "desc" },
      take: 30,
      select: { date: true, weightKg: true },
    }),
  ])

  const keyOf = (d: Date) => dayKey(d)
  const completed = sessions.filter((s) => s.status === "COMPLETED")
  const inRange = (s: { date: Date }, fromKey: string, toKey: string) => {
    const k = keyOf(s.date)
    return k >= fromKey && k < toKey
  }

  /* Prontidão (check-in de hoje) */
  const todayCheckIn = checkIn && checkIn.date.toISOString().slice(0, 10) === today ? checkIn : null
  const score = todayCheckIn ? readinessScore(todayCheckIn) : null
  const readiness = {
    score,
    headline: score === null ? "Faça o check-in de hoje" : readinessHeadline(score),
    details: todayCheckIn
      ? [
          todayCheckIn.hrvMs ? `HRV ${todayCheckIn.hrvMs} ms` : null,
          todayCheckIn.restingHr ? `FC repouso ${todayCheckIn.restingHr} bpm` : null,
          todayCheckIn.sleepMinutes !== null ? `Sono ${formatSleep(todayCheckIn.sleepMinutes)}` : null,
          todayCheckIn.soreness !== null ? `Dor muscular ${todayCheckIn.soreness}/10` : null,
        ].filter(Boolean) as string[]
      : ["Sono, dor e disposição em 30 segundos na aba Atleta"],
  }

  /* Carga aguda (7 dias) : crônica (média semanal de 28 dias) */
  const acute = completed.filter((s) => inRange(s, addDays(today, -6), tomorrow)).reduce((a, s) => a + sessionLoad(s), 0)
  const chronic =
    completed.filter((s) => inRange(s, addDays(today, -27), tomorrow)).reduce((a, s) => a + sessionLoad(s), 0) / 4
  const ratio = chronic > 0 ? acute / chronic : null
  // A relação só faz sentido com ~4 semanas de histórico.
  const firstLoaded = completed.find((s) => sessionLoad(s) > 0)
  const calibrating = !firstLoaded || dayKey(firstLoaded.date) > addDays(today, -21)
  const loadRatio = {
    value: ratio === null ? "—" : formatNumber(ratio, 2),
    zone:
      ratio === null
        ? "Registre treinos com duração e RPE"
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
  } as const

  /* Sessões da semana */
  const week = sessions.filter((s) => inRange(s, thisWeek, addDays(thisWeek, 7)))
  const weekSessions = {
    done: week.filter((s) => s.status === "COMPLETED").length,
    planned: week.filter((s) => s.status !== "SKIPPED").length,
  }

  const weekPlan = Array.from({ length: 7 }, (_, i) => {
    const key = addDays(thisWeek, i)
    const items = week.filter((s) => keyOf(s.date) === key)
    return {
      key,
      day: weekdayShortOf(key),
      title: items.length ? items.map((s) => s.title).join(" + ") : "Descanso",
      rest: !items.length,
      done: items.length > 0 && items.every((s) => s.status === "COMPLETED"),
      missed: key < today && items.some((s) => s.status !== "COMPLETED"),
      today: key === today,
    }
  })

  /* Cartões de números */
  const last7 = completed.filter((s) => inRange(s, addDays(today, -6), tomorrow))
  const prev7 = completed.filter((s) => inRange(s, addDays(today, -13), addDays(today, -6)))
  const volume = last7.filter((s) => s.kind === "GYM").reduce((a, s) => a + sessionVolume(s), 0)
  const prevVolume = prev7.filter((s) => s.kind === "GYM").reduce((a, s) => a + sessionVolume(s), 0)
  const volumeChange = prevVolume ? ((volume - prevVolume) / prevVolume) * 100 : null
  const games = last7.filter((s) => s.kind === "FOOTBALL")

  const latestWeight = weights[0]
  const weightFourWeeksAgo = weights.find(
    (w) => w.date.toISOString().slice(0, 10) <= addDays(today, -28)
  )

  const lift = mainLift(completed, today)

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
    },
    {
      label: "Futebol (7d)",
      value: String(games.length),
      unit: games.length === 1 ? "jogo" : "jogos",
      hint: games.length ? `${games.reduce((a, s) => a + (s.durationMin ?? 0), 0)} min em campo` : "Nenhum registrado",
    },
    {
      label: "Peso em jejum",
      value: latestWeight ? formatNumber(latestWeight.weightKg!, 1) : "—",
      unit: latestWeight ? "kg" : undefined,
      hint: !latestWeight
        ? "Registre no check-in"
        : weightFourWeeksAgo
          ? `${formatSigned(latestWeight.weightKg! - weightFourWeeksAgo.weightKg!)} kg em 4 semanas`
          : `Em ${dayMonthLabel(latestWeight.date.toISOString().slice(0, 10))}`,
    },
    lift
      ? {
          label: `${lift.name} (1RM est.)`,
          value: formatNumber(lift.current, 0),
          unit: "kg",
          hint: lift.change === null ? "Primeiras semanas de registro" : `${formatSigned(lift.change, 0)} kg em 4 semanas`,
          trend: lift.change === null ? undefined : lift.change > 0 ? "up" : lift.change < 0 ? "down" : "flat",
        }
      : { label: "Força (1RM est.)", value: "—", hint: "Registre séries com carga" },
  ]

  /* Gráfico de carga semanal */
  const weeklyLoad = Array.from({ length: WEEKS_OF_LOAD }, (_, i) => {
    const start = addDays(firstWeek, i * 7)
    const items = completed.filter((s) => inRange(s, start, addDays(start, 7)))
    return {
      week: i === WEEKS_OF_LOAD - 1 ? "Atual" : `S-${WEEKS_OF_LOAD - 1 - i}`,
      academia: items.filter((s) => s.kind !== "FOOTBALL").reduce((a, s) => a + sessionLoad(s), 0),
      futebol: items.filter((s) => s.kind === "FOOTBALL").reduce((a, s) => a + sessionLoad(s), 0),
    }
  })

  /* Últimas sessões */
  const recentSessions = completed
    .slice()
    .reverse()
    .slice(0, 5)
    .map((s) => ({
      id: s.id,
      date: shortDateLabel(keyOf(s.date)),
      title: s.title,
      kind: s.kind,
      durationMin: s.durationMin,
      rpe: s.rpe,
      highlight: sessionHighlight(s),
    }))

  return {
    header: {
      dateLabel: longDateLabel(today),
      greeting: `${greeting()}, ${athlete.name.split(" ")[0]}`,
    },
    readiness,
    loadRatio,
    weekSessions,
    weekPlan,
    stats,
    weeklyLoad,
    recentSessions,
  }
}

export type Dashboard = Awaited<ReturnType<typeof getDashboard>>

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
