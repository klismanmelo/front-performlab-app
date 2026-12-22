import type { WeekFacts } from "@/lib/weekly-summary"

/** "5 treinos · 2 jogos · 1 recorde" */
export function weekTeaser(f: WeekFacts) {
  const n = (v: number, one: string, many: string) => (v ? `${v} ${v === 1 ? one : many}` : null)
  return (
    [n(f.training.sessions, "treino", "treinos"), n(f.training.games, "jogo", "jogos"), n(f.prs.length, "recorde", "recordes")]
      .filter(Boolean)
      .join(" · ") || "Sem treinos, mas o seu corpo deixou recados"
  )
}
