/*
 * Recuperação ativa: yoga, alongamento, mobilidade e caminhada leve.
 * Regras puras (sem banco), usadas pelo Painel e pela carga.
 *
 * Não entra na nota da Prontidão: se ajuda, o efeito já aparece na VFC, no
 * sono e na disposição do dia seguinte. Aqui ela é um hábito com meta semanal,
 * como a água, que sobe com o desgaste da semana.
 *
 * Evidências (documento "Yoga, alongamento e mobilidade na Prontidão"):
 * - Alongar depois do treino não reduz a dor nem acelera a volta da força
 *   (Afonso 2021, Zhang 2025); movimento leve reduz a dor (Dupuy 2018).
 * - Respiração lenta aumenta a VFC vagal (Laborde 2022); yoga melhora o sono
 *   (Wang 2020) e a amplitude de movimento (Arntz 2023, Polsgrove 2016).
 * - Mais de 60 s de alongamento estático por músculo antes de jogo reduz força
 *   e potência em 4 a 7,5% (Chaabene 2019).
 */

/* ------------------------------ O que conta ------------------------------- */

/** Tipos do Watch (no padrão do Strava) que são recuperação ativa. */
export const RECOVERY_SPORT_TYPES = ["Yoga", "Pilates", "Flexibility", "Cooldown", "MindAndBody", "TaiChi"] as const

/** Treinos antigos importados como "Workout": reconhece pelo nome do app Saúde. */
const RECOVERY_NAME = /ioga|yoga|pilates|flexib|alonga|stretch|mobilid|mobility|desaquec|cooldown|cool down|mente e corpo|mind and body|tai ?chi/

/** Caminhada com FC média abaixo disto (fração da FC máxima) conta como leve. */
export const LIGHT_WALK_HR = 0.65
/** Teto de caminhada que conta por dia (min): a meta é de mobilidade, não de passos. */
export const WALK_CAP_MIN = 30

const deburr = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()

export type RecoveryWorkoutLike = { name: string; sportType: string; avgHr?: number | null }

/** Yoga, pilates, flexibilidade, desaquecimento, mente e corpo ou tai chi. */
export function isMobilityWorkout(w: RecoveryWorkoutLike) {
  return (RECOVERY_SPORT_TYPES as readonly string[]).includes(w.sportType) || RECOVERY_NAME.test(deburr(w.name))
}

/** Caminhada leve: FC média abaixo de 65% da máxima (sem FC, conta como leve). */
export function isLightWalk(w: RecoveryWorkoutLike, maxHr: number) {
  return w.sportType === "Walk" && (!w.avgHr || w.avgHr < LIGHT_WALK_HR * maxHr)
}

/** Treino do Watch que é recuperação ativa (e por isso fica fora da carga). */
export function isRecoveryWorkout(w: RecoveryWorkoutLike, maxHr: number) {
  return isMobilityWorkout(w) || isLightWalk(w, maxHr)
}

/* --------------------------- Registro manual ------------------------------ */

export const MOBILITY_KINDS = { mobilidade: "Mobilidade", alongamento: "Alongamento", yoga: "Yoga", respiracao: "Respiração" } as const
export type MobilityKind = keyof typeof MOBILITY_KINDS

export type MobilityEntry = {
  /** Gerado no navegador, para reenvio seguro. */
  id: string
  min: number
  kind: MobilityKind
  /** Instante do registro (ISO). */
  at: string
}

export const MOBILITY_PRESETS = [10, 15, 20] as const
export const MOBILITY_MIN_MIN = 1
export const MOBILITY_MAX_MIN = 120
export const MOBILITY_MAX_ENTRIES = 20

/** Lê `sources.mobilityLog` de um dia do Saúde (lista vazia sem registro). */
export function readMobilityLog(sources: unknown): MobilityEntry[] {
  if (!sources || typeof sources !== "object") return []
  const raw = (sources as Record<string, unknown>).mobilityLog
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (e): e is MobilityEntry =>
      !!e &&
      typeof e === "object" &&
      typeof e.id === "string" &&
      typeof e.min === "number" &&
      typeof e.at === "string" &&
      typeof e.kind === "string" &&
      e.kind in MOBILITY_KINDS
  )
}

/* ------------------------------ Meta semanal ------------------------------ */

/** Meta-base da semana (min): 3 sessões de ~20 min (ACSM: 2 a 3 vezes por semana). */
export const BASE_GOAL_MIN = 60
export const GAME_EXTRA_MIN = 20
export const HEAVY_DAY_EXTRA_MIN = 15
export const SLEEP_EXTRA_MIN = 15
export const ACWR_EXTRA_MIN = 15
/** ACWR acima disto já pede mais recuperação (topo da zona ideal). */
export const ACWR_RECOVERY = 1.3
export const MAX_GOAL_MIN = 150

export type GoalInputs = {
  /** Dias com jogo/futebol nesta semana, até hoje. */
  games: number
  /** Dias desta semana (sem futebol) com treino bem mais pesado que o normal. */
  heavyDays: number
  /** Dívida de sono de 7 dias passou do alerta (lib/readiness.ts). */
  sleepDebt: boolean
  acwr: number | null
  acwrCalibrating: boolean
}

export type GoalPart = { key: string; min: number; label: string }

/** Meta da semana: base + extras pelo desgaste, com teto. Os extras dizem o porquê. */
export function weeklyGoal(i: GoalInputs) {
  const parts: GoalPart[] = []
  if (i.games > 0) parts.push({ key: "games", min: i.games * GAME_EXTRA_MIN, label: i.games === 1 ? "1 jogo" : `${i.games} jogos` })
  if (i.heavyDays > 0) {
    parts.push({
      key: "heavy",
      min: i.heavyDays * HEAVY_DAY_EXTRA_MIN,
      label: i.heavyDays === 1 ? "1 treino pesado" : `${i.heavyDays} treinos pesados`,
    })
  }
  if (i.sleepDebt) parts.push({ key: "sleep", min: SLEEP_EXTRA_MIN, label: "dívida de sono" })
  if (i.acwr !== null && !i.acwrCalibrating && i.acwr > ACWR_RECOVERY) {
    parts.push({ key: "acwr", min: ACWR_EXTRA_MIN, label: "carga subindo rápido" })
  }
  const goal = Math.min(MAX_GOAL_MIN, BASE_GOAL_MIN + parts.reduce((a, p) => a + p.min, 0))
  return { goal, parts }
}

/** "+40 min: 2 jogos e dívida de sono" (null sem extras). */
export function goalReasonText(parts: GoalPart[], goal: number) {
  if (!parts.length) return null
  const labels = parts.map((p) => p.label)
  const list = labels.length > 1 ? `${labels.slice(0, -1).join(", ")} e ${labels.at(-1)}` : labels[0]
  return `+${goal - BASE_GOAL_MIN} min: ${list}`
}

/* ---------------------------- Sugestão do dia ----------------------------- */

export type SuggestionInputs = {
  /** Minutos de recuperação ativa já feitos hoje. */
  doneToday: number
  /** Minutos que faltam para a meta da semana. */
  missingWeek: number
  /** Jogo hoje (marcado em "Tenho jogo" ou planejado). */
  gameToday: boolean
  hoursSinceFootball: number | null
  heavyYesterday: boolean
  /** Veredito do dia (lib/readiness.ts). */
  dayLevel: "hard" | "easy" | "rest" | null
  /** Dívida de sono ou 3 noites ruins seguidas. */
  sleepIssue: boolean
}

export type Suggestion = { key: string; text: string; tone: "good" | "info" | "warn" }

/** O que fazer de recuperação ativa hoje (null quando não há nada a sugerir). */
export function daySuggestion(i: SuggestionInputs): Suggestion | null {
  if (i.doneToday >= 10) return { key: "done", tone: "good", text: `Recuperação ativa feita hoje: ${Math.round(i.doneToday)} min.` }
  if (i.gameToday) {
    return {
      key: "game",
      tone: "warn",
      text: "Dia de jogo: só aquecimento dinâmico. Evite alongamento estático longo (mais de 60 s por músculo) antes de jogar.",
    }
  }
  if (i.hoursSinceFootball !== null && i.hoursSinceFootball < 48) {
    return {
      key: "post-game",
      tone: "info",
      text: "Pós-jogo: 15 a 20 min de yoga leve ou mobilidade de quadril, posterior e adutores, com respiração lenta no fim.",
    }
  }
  if (i.dayLevel === "rest") {
    return { key: "rest", tone: "info", text: "Dia de descanso: 10 a 15 min de yoga restaurativo ou respiração lenta, nada intenso." }
  }
  if (i.heavyYesterday) {
    return { key: "heavy", tone: "info", text: "Treino pesado ontem: 15 a 20 min de mobilidade leve e uma caminhada." }
  }
  if (i.sleepIssue) {
    return { key: "sleep", tone: "info", text: "Sono em dívida: 10 min de respiração lenta ou yoga suave antes de dormir." }
  }
  if (i.missingWeek > 0) {
    return { key: "week", tone: "info", text: `Faltam ${Math.round(i.missingWeek)} min na semana: encaixe 15 min de mobilidade hoje.` }
  }
  return null
}

/** "1h05" ou "45 min". */
export function formatMinutes(min: number) {
  const m = Math.round(min)
  return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}` : `${m} min`
}
