import type { BodySide, ExerciseTracking } from "@/generated/prisma/client"
import { formatNumber } from "@/lib/format"

/** O que a linha de séries precisa de cada série. */
export type SetLike = {
  reps: number | null
  loadKg: number | null
  durationSec: number | null
  distanceM: number | null
  heightCm: number | null
  side: BodySide | null
}

const kg = (v: number) => `${formatNumber(v, 2)}kg`

/**
 * Séries agrupadas: "3x8 72,5kg", "8x70kg, 2x6 75kg", "3x45s E/D", "3x5 60cm"...
 * Usado na descrição do Strava e no Histórico.
 */
export function setsLine(tracking: ExerciseTracking, sets: SetLike[]) {
  const piece = (s: SetLike) => {
    switch (tracking) {
      case "REPS_LOAD":
        return { reps: s.reps ?? 0, unit: s.loadKg ? kg(s.loadKg) : "" }
      case "REPS_ONLY":
        return { reps: s.reps ?? 0, unit: s.loadKg ? `+${kg(s.loadKg)}` : "" }
      case "REPS_HEIGHT":
        return { reps: s.reps ?? 0, unit: s.heightCm ? `${formatNumber(s.heightCm)}cm` : "" }
      case "TIME":
        return { reps: `${s.durationSec ?? 0}s`, unit: s.side === "BOTH" ? "E/D" : s.side === "LEFT" ? "E" : s.side === "RIGHT" ? "D" : "" }
      case "DISTANCE":
        return { reps: `${formatNumber(s.distanceM ?? 0)}m`, unit: s.durationSec ? `${s.durationSec}s` : "" }
    }
  }
  const groups: { count: number; reps: string | number; unit: string }[] = []
  for (const s of sets) {
    const p = piece(s)
    const last = groups.at(-1)
    if (last && last.reps === p.reps && last.unit === p.unit) last.count++
    else groups.push({ count: 1, ...p })
  }
  return groups.map((g) => `${g.count}x${g.reps}${g.unit ? ` ${g.unit}` : ""}`).join(", ")
}
