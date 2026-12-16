import { dayKey } from "@/lib/dates"
import { workoutKind } from "@/lib/services/week-days"
import { sessionWindow } from "@/lib/weather"

/*
 * Liga cada sessão registrada no app ao treino do Apple Watch que é o mesmo
 * treino. A sessão continua sendo a fonte do que o atleta anotou (RPE,
 * duração, energia, notas); do Watch vem só o que a sessão não tem: FC,
 * distância e calorias. A ligação é feita na leitura, então um treino do
 * Watch importado depois do registro manual aparece sozinho, sem migração.
 *
 * 1. Horário: sessão cronometrada ("Iniciar treino") que cruza o treino do Watch.
 * 2. Tipo e dia: sem horário confiável (registro feito em casa, depois do
 *    jogo), vale o treino do Watch do mesmo tipo no mesmo dia, o mais perto
 *    do horário da sessão.
 *
 * Cada treino do Watch fica com uma sessão só.
 */

export type MatchSession = {
  id: string
  kind: string
  date: Date
  startedAt: Date | null
  durationMin: number | null
}
export type MatchWorkout = { start: Date; end: Date; sportType: string }

/** Distância em ms entre dois intervalos (0 quando se cruzam). */
function gap(a0: number, a1: number, b0: number, b1: number) {
  return Math.max(0, Math.max(a0, b0) - Math.min(a1, b1))
}

/** Sessão → treino do Watch que é o mesmo treino. */
export function matchWatchWorkouts<S extends MatchSession, W extends MatchWorkout>(
  sessions: S[],
  workouts: W[]
): Map<string, W> {
  const out = new Map<string, W>()
  const used = new Set<W>()
  const windowOf = (s: S) => {
    const w = sessionWindow(s)
    return [w.start.getTime(), w.end.getTime()] as const
  }

  // 1. Horário: só sessões cronometradas, porque sem "Iniciar treino" o
  // horário é o do registro, que pode ser bem depois do treino.
  for (const s of sessions) {
    if (!s.startedAt) continue
    const [s0, s1] = windowOf(s)
    const hit = workouts.find((w) => !used.has(w) && gap(s0, s1, w.start.getTime(), w.end.getTime()) === 0)
    if (hit) {
      out.set(s.id, hit)
      used.add(hit)
    }
  }

  // 2. Mesmo tipo no mesmo dia, o mais perto do horário da sessão.
  for (const s of sessions) {
    if (out.has(s.id)) continue
    const day = dayKey(s.date)
    const [s0, s1] = windowOf(s)
    const candidates = workouts
      .filter((w) => !used.has(w) && workoutKind[w.sportType] === s.kind && dayKey(w.start) === day)
      .sort((a, b) => gap(s0, s1, a.start.getTime(), a.end.getTime()) - gap(s0, s1, b.start.getTime(), b.end.getTime()))
    if (candidates[0]) {
      out.set(s.id, candidates[0])
      used.add(candidates[0])
    }
  }
  return out
}
