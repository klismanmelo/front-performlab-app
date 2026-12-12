/**
 * Dados ilustrativos que ainda não têm fonte real: tudo aqui virá do
 * Strava / Apple Watch quando a integração entrar. O resto das telas já lê
 * o banco (lib/services).
 */
import type { StatCardData } from "@/lib/types"

export const syncStatus = {
  label: "Strava: conecte e ligue seus treinos na tela Atleta",
  short: "Strava na tela Atleta",
}

/* -------------------------------- Evolução -------------------------------- */

export const evolutionPeriods = [
  { value: "4s", label: "4 sem" },
  { value: "12s", label: "12 sem" },
  { value: "6m", label: "6 meses" },
] as const

export type EvolutionPeriod = (typeof evolutionPeriods)[number]["value"]

/** Quantas semanas cada período mostra */
export const periodWeeks: Record<EvolutionPeriod, number> = {
  "4s": 4,
  "12s": 12,
  "6m": 26,
}

/** Exemplo: distância e sprints por jogo virão das atividades do Strava. */
export const footballGames = [
  { game: "J1", distancia: 6.8, sprints: 12 },
  { game: "J2", distancia: 7.1, sprints: 14 },
  { game: "J3", distancia: 6.4, sprints: 13 },
  { game: "J4", distancia: 7.4, sprints: 17 },
  { game: "J5", distancia: 7.2, sprints: 15 },
  { game: "J6", distancia: 7.5, sprints: 19 },
  { game: "J7", distancia: 7.4, sprints: 18 },
  { game: "J8", distancia: 7.8, sprints: 21 },
]

/** Exemplo: VO2 máx e 5 km estimado virão do Apple Watch / Strava. */
export const stravaKpis: StatCardData[] = [
  { label: "VO2 máx (Watch)", value: "44,1", hint: "1,8 em 12 semanas", trend: "up" },
  { label: "5 km estimado", value: "28:50", hint: "1:56 desde o início", trend: "down" },
]
