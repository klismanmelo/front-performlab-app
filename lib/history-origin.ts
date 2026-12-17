/** De onde veio o treino do Histórico. */
export type HistoryOrigin = "APP" | "APP_WATCH" | "WATCH"

export const originLabels: Record<HistoryOrigin, string> = {
  APP: "Prime Atleta",
  APP_WATCH: "Prime Atleta + Watch",
  WATCH: "Apple Watch",
}
