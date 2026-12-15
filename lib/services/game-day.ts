import { z } from "zod"

import type { Prisma } from "@/generated/prisma/client"
import { prisma } from "@/lib/db"
import { addDays, APP_TIMEZONE, dayKey, startOfDayInstant } from "@/lib/dates"
import { gameVerdict, gameWaterPlan, readPregame, type GameInputs, type Pregame } from "@/lib/game-day"
import { heatLevel } from "@/lib/weather"
import { getCurrentAthleteId } from "./athlete"

/*
 * "Tenho jogo": o atleta marca um jogo que não estava no plano (hoje ou
 * amanhã, com horário). Vira uma sessão de futebol planejada, que já entra na
 * meta de água e é concluída pelo registro normal do jogo (tela Treino).
 */

export const gameMarkSchema = z.object({
  day: z.enum(["today", "tomorrow"]),
  kickoff: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Horário inválido"),
  durationMin: z.number().int().min(20).max(180),
  type: z.enum(["casual", "official"]),
  health: z.enum(["ok", "mild", "limits", "sick"]),
})

export type GameMarkInput = z.infer<typeof gameMarkSchema>

const TITLES = { casual: "Jogo", official: "Jogo oficial" } as const

/** Instante do horário "HH:MM" no dia local `key`. */
function kickoffInstant(key: string, hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number)
  return new Date(startOfDayInstant(key).getTime() + (h * 60 + m) * 60_000)
}

/** Jogos marcados ainda não registrados entre hoje e amanhã. */
async function markedGames(userId: string, today: string) {
  const rows = await prisma.trainingSession.findMany({
    where: {
      userId,
      status: "PLANNED",
      kind: "FOOTBALL",
      date: { gte: startOfDayInstant(today), lt: startOfDayInstant(addDays(today, 2)) },
    },
    orderBy: { date: "asc" },
    select: { id: true, title: true, date: true, durationMin: true, pregame: true },
  })
  return rows
    .map((r) => ({ ...r, pregame: readPregame(r.pregame) }))
    .filter((r): r is typeof r & { pregame: Pregame } => r.pregame !== null)
}

/** Marca (ou corrige) o jogo do dia. Um jogo marcado por dia: marcar de novo atualiza. */
export async function markGame(input: GameMarkInput) {
  const userId = await getCurrentAthleteId()
  const today = dayKey()
  const key = input.day === "today" ? today : addDays(today, 1)
  const date = kickoffInstant(key, input.kickoff)
  const pregame: Pregame = { type: input.type, health: input.health, markedAt: new Date().toISOString() }
  const existing = (await markedGames(userId, today)).find((g) => dayKey(g.date) === key)
  const data = {
    title: TITLES[input.type],
    date,
    durationMin: input.durationMin,
    pregame: pregame as unknown as Prisma.InputJsonObject,
  }
  if (existing) return prisma.trainingSession.update({ where: { id: existing.id }, data, select: { id: true } })
  return prisma.trainingSession.create({
    data: { ...data, kind: "FOOTBALL", status: "PLANNED", user: { connect: { id: userId } } },
    select: { id: true },
  })
}

/** Desmarca um jogo marcado (só os planejados pelo "Tenho jogo"). */
export async function cancelGame(id: string) {
  const userId = await getCurrentAthleteId()
  const game = await prisma.trainingSession.findFirst({
    where: { id, userId, status: "PLANNED", kind: "FOOTBALL" },
    select: { id: true, pregame: true },
  })
  if (!game || !readPregame(game.pregame)) return false
  await prisma.trainingSession.delete({ where: { id: game.id } })
  return true
}

/* ------------------------------- Painel ------------------------------------ */

type GameContext = Omit<GameInputs, "dayKey" | "health" | "hoursSinceFootball" | "kickoffHour" | "heatKey"> & {
  /** Fins dos futebóis já feitos (app e Apple Watch). */
  footballEnds: Date[]
  weightKg: number | null
  /** Sensação térmica máxima de hoje na região (null sem local). */
  maxApparentC: number | null
}

const hourOf = (d: Date) =>
  Number(new Intl.DateTimeFormat("en-US", { timeZone: APP_TIMEZONE, hour: "numeric", hourCycle: "h23" }).format(d))
const clock = (d: Date) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: APP_TIMEZONE, hour: "2-digit", minute: "2-digit" }).format(d)

/**
 * O jogo marcado mais próximo (hoje ou amanhã), com o veredito e o plano de
 * água. Jogo de amanhã ainda não tem veredito: ele sai com o sono desta noite.
 */
export async function getGameDay(userId: string, today: string, ctx: GameContext) {
  const games = await markedGames(userId, today)
  const game = games[0]
  if (!game) return null
  const key = dayKey(game.date)
  const isToday = key === today
  const durationMin = game.durationMin ?? 90
  const base = {
    id: game.id,
    title: game.title,
    isToday,
    kickoff: game.date.toISOString(),
    kickoffLabel: `${isToday ? "Hoje" : "Amanhã"} às ${clock(game.date)}`,
    durationMin,
    type: game.pregame.type,
    health: game.pregame.health,
    /** Já passou do fim do jogo: o Painel oferece registrar. */
    finished: Date.now() > game.date.getTime() + durationMin * 60_000,
  }
  if (!isToday) return { ...base, verdict: null, water: null }

  const heatKey = ctx.maxApparentC !== null ? heatLevel(ctx.maxApparentC).key : null
  const lastFootball = ctx.footballEnds
    .filter((d) => d.getTime() < game.date.getTime())
    .sort((a, b) => b.getTime() - a.getTime())[0]
  const verdict = gameVerdict({
    ...ctx,
    dayKey: key,
    health: game.pregame.health,
    hoursSinceFootball: lastFootball ? (game.date.getTime() - lastFootball.getTime()) / 3_600_000 : null,
    kickoffHour: hourOf(game.date),
    heatKey,
  })
  const water = gameWaterPlan({ kickoff: game.date, durationMin, weightKg: ctx.weightKg, heatKey, timeZone: APP_TIMEZONE })
  return { ...base, verdict, water }
}

export type GameDay = NonNullable<Awaited<ReturnType<typeof getGameDay>>>
