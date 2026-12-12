/**
 * Constantes de interface que ainda moram aqui (texto do status e períodos da
 * Evolução). Os números das telas vêm do banco e do Strava (lib/services).
 */
export const syncStatus = {
  label: "Dados do Strava ficam em cache por até 7 dias",
  short: "Strava · cache 7 dias",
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
