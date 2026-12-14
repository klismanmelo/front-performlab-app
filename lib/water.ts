/*
 * Água: regras que valem no servidor e no navegador (sem banco).
 *
 * O registro manual fica no próprio dia do Saúde (`HealthDaily`), sem tabela
 * nova: os copos vão em `sources.waterLog` e o total do dia continua em
 * `waterMl`, que é o que o Painel, a Evolução e os gráficos já leem.
 *
 * Para não contar duas vezes a mesma água (quem registra no app e também no
 * Saúde), o total do dia é o MAIOR entre a soma dos registros do app e o valor
 * que veio do Saúde, nunca a soma dos dois.
 */

export type WaterEntry = {
  /** Gerado no navegador, para o "desfazer" funcionar antes da resposta do servidor. */
  id: string
  ml: number
  /** Instante do registro (ISO). */
  at: string
}

export type WaterLog = {
  entries: WaterEntry[]
  /** Água do dia vinda do Saúde (Health Auto Export), ou null se não veio. */
  healthMl: number | null
}

/** Água de hoje como o navegador recebe (Painel e botão rápido). */
export type ClientWater = {
  date: string
  entries: WaterEntry[]
  healthMl: number | null
  goal: number
  trainingDay: boolean
  gameDay: boolean
  /** "Calor alto" quando o clima de hoje aumentou a meta, senão null. */
  heat: string | null
}

/**
 * Por que a meta subiu hoje: "dia de jogo com calor alto", "dia de treino" ou
 * "calor alto na região" (null se não subiu).
 */
export function goalReason(w: Pick<ClientWater, "trainingDay" | "gameDay" | "heat">) {
  const day = w.gameDay ? "dia de jogo" : w.trainingDay ? "dia de treino" : null
  const heat = w.heat?.toLowerCase() ?? null
  if (day && heat) return `${day} com ${heat}`
  return day ?? (heat ? `${heat} na região` : null)
}

/** Botões de um toque. */
export const WATER_PRESETS = [250, 500, 750] as const
export const WATER_MIN_ML = 10
export const WATER_MAX_ML = 2000
/** Teto de registros num dia, só para o JSON não crescer sem limite. */
export const WATER_MAX_ENTRIES = 100

export function sumEntries(entries: WaterEntry[]) {
  return entries.reduce((a, e) => a + e.ml, 0)
}

/** Total do dia: o maior entre o app e o Saúde (null se nenhum dos dois tem água). */
export function waterTotal(log: WaterLog): number | null {
  if (!log.entries.length && log.healthMl === null) return null
  return Math.max(sumEntries(log.entries), log.healthMl ?? 0)
}

/** Lê `sources.waterLog` de um dia do Saúde. Null quando o dia não tem registro manual. */
export function readWaterLog(sources: unknown): WaterLog | null {
  if (!sources || typeof sources !== "object") return null
  const raw = (sources as Record<string, unknown>).waterLog
  if (!raw || typeof raw !== "object") return null
  const { entries, healthMl } = raw as { entries?: unknown; healthMl?: unknown }
  const list = Array.isArray(entries)
    ? entries.filter(
        (e): e is WaterEntry =>
          !!e && typeof e === "object" && typeof e.id === "string" && typeof e.ml === "number" && typeof e.at === "string"
      )
    : []
  return { entries: list, healthMl: typeof healthMl === "number" ? healthMl : null }
}

/** "1,2" (litros com uma casa). */
export function formatLiters(ml: number) {
  return (Math.round(ml / 100) / 10).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

/** "250 mL" ou "1,2 L". */
export function formatMl(ml: number) {
  return ml >= 1000 ? `${formatLiters(ml)} L` : `${Math.round(ml)} mL`
}
