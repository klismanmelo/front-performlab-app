import { isRecoveryWorkout } from "@/lib/active-recovery"
import { dayKey, weekdayShortOf } from "@/lib/dates"
import { formatNumber } from "@/lib/format"

/*
 * Como cada dia foi cumprido: sessões registradas no app (do protocolo ou
 * livres) e treinos do Apple Watch importados do Saúde. Usado pelo Painel
 * ("Esta semana", carga) e pela Evolução (frequência e treinos perdidos),
 * para as duas telas contarem do mesmo jeito.
 */

export type WeekSession = {
  title: string
  kind: string
  status: string
  date: Date
  startedAt: Date | null
  durationMin: number | null
}
export type WeekWorkout = { name: string; sportType: string; start: Date; end: Date; distanceKm: number | null }

/** FC máxima do perfil, ou 220 − idade, ou 190. */
export function athleteMaxHr(a: { maxHeartRate: number | null; birthDate: Date | null }) {
  if (a.maxHeartRate) return a.maxHeartRate
  if (a.birthDate) {
    const age = (Date.now() - a.birthDate.getTime()) / (365.25 * 24 * 3600_000)
    if (age > 10 && age < 90) return Math.round(220 - age)
  }
  return 190
}

/**
 * RPE estimado pela FC média do treino (% da FC máxima): 50% ≈ 2, 60% ≈ 4,
 * 70% ≈ 6, 80% ≈ 8, 90%+ ≈ 10. Sem FC, assume 5 (moderado).
 */
export function estimateRpe(avgHr: number | null, maxHr: number) {
  if (!avgHr) return 5
  const rpe = Math.round((avgHr / maxHr - 0.5) * 20 + 2)
  return Math.min(10, Math.max(1, rpe))
}

/** True quando o treino do Watch já é uma das sessões registradas no dia. */
export function isLogged(w: WeekWorkout, sameDayCompleted: WeekSession[]) {
  const kind = workoutKind[w.sportType]
  if (kind && sameDayCompleted.some((s) => s.kind === kind)) return true
  return sameDayCompleted.some((s) => overlapsTimed(s, w))
}

const workoutLabels: Record<string, string> = {
  Run: "Corrida",
  TrailRun: "Corrida",
  Walk: "Caminhada",
  Hike: "Trilha",
  Soccer: "Futebol",
  WeightTraining: "Musculação",
  HighIntensityIntervalTraining: "HIIT",
  Ride: "Bike",
  Swim: "Natação",
  Yoga: "Yoga",
  Pilates: "Pilates",
  Flexibility: "Flexibilidade",
  Cooldown: "Desaquecimento",
  MindAndBody: "Mente e corpo",
  TaiChi: "Tai chi",
  Elliptical: "Elíptico",
  Rowing: "Remo",
}
/** Tipo de sessão que cada treino do Watch cumpre (um jogo gravado no Watch cumpre o "Jogo" planejado). */
export const workoutKind: Record<string, string> = {
  Soccer: "FOOTBALL",
  WeightTraining: "GYM",
  Run: "CARDIO",
  TrailRun: "CARDIO",
  Walk: "RECOVERY",
  Yoga: "RECOVERY",
  Pilates: "RECOVERY",
  Flexibility: "RECOVERY",
  Cooldown: "RECOVERY",
  MindAndBody: "RECOVERY",
  TaiChi: "RECOVERY",
}

export function workoutLabel(w: WeekWorkout) {
  const label = /funcional|functional/i.test(w.name) ? "Funcional" : (workoutLabels[w.sportType] ?? w.name)
  return w.distanceKm && w.distanceKm >= 0.5 ? `${label} ${formatNumber(w.distanceKm, 1)} km` : label
}

/** True quando o treino do Watch cruza o horário cronometrado da sessão. */
function overlapsTimed(s: WeekSession, w: WeekWorkout) {
  // Sem "Iniciar treino" o horário da sessão é o do registro, que pode ser
  // bem depois do treino: aí não dá para comparar horários.
  if (!s.startedAt) return false
  return Math.min(s.date.getTime(), w.end.getTime()) - Math.max(s.startedAt.getTime(), w.start.getTime()) > 0
}

/**
 * Um dia de "Esta semana". Feito = qualquer treino realizado: sessão registrada
 * (do protocolo ou livre) ou treino do Apple Watch importado do Saúde. Se o que
 * foi feito não é o que estava planejado, o planejado aparece como substituído,
 * sem marcar o dia como falha. Falha (X) só quando o dia passou sem treino.
 */
export function weekDay(key: string, today: string, week: WeekSession[], workouts: WeekWorkout[]) {
  const items = week.filter((s) => dayKey(s.date) === key)
  const completed = items.filter((s) => s.status === "COMPLETED")
  const planned = items.filter((s) => s.status === "PLANNED")

  // Treinos do Saúde que não são uma sessão já registrada (mesmo horário, ou
  // musculação do Watch no dia em que a musculação foi anotada à mão).
  const imported = workouts.filter((w) => dayKey(w.start) === key && !isLogged(w, completed))
  // Planejado cumprido por um treino do Watch do mesmo tipo: fica o nome do plano.
  const used = new Set<WeekWorkout>()
  const fulfilled = planned.filter((p) => {
    const w = imported.find((w) => !used.has(w) && workoutKind[w.sportType] === p.kind)
    if (w) used.add(w)
    return !!w
  })
  const pending = planned.filter((p) => !fulfilled.includes(p))
  const extra = imported.filter((w) => !used.has(w))

  // Dois registros iguais no mesmo dia viram um só rótulo ("Corrida 5,2 km").
  const doneTitles = [
    ...new Set([...completed.map((s) => s.title), ...fulfilled.map((s) => s.title), ...extra.map(workoutLabel)]),
  ]
  const done = doneTitles.length > 0
  // O que estava planejado e não foi feito, mas o dia teve outro treino.
  const replaced = done && pending.length ? pending.map((s) => s.title).join(" + ") : null

  return {
    key,
    day: weekdayShortOf(key),
    title: done ? doneTitles.join(" + ") : pending.length ? pending.map((s) => s.title).join(" + ") : "Descanso",
    rest: !done && !pending.length,
    done,
    planned: planned.length > 0 || completed.length > 0,
    /** Título do planejado que deu lugar ao treino feito (ex.: "Jogo"). */
    replaced,
    missed: !done && key < today && pending.length > 0,
    today: key === today,
    /** Treinos feitos no dia: sessões concluídas + treinos do Watch (cumprindo o plano ou extras). */
    doneCount: completed.length + fulfilled.length + extra.length,
    /** Planejados que ficaram sem treino nenhum no dia (dia já passou). */
    missedCount: !done && key < today ? pending.length : 0,
  }
}


/**
 * Tipo de sessão de um treino do Watch para a carga: futebol, academia ou
 * cardio/outros (corrida, caminhada, bike...). Musculação e funcional contam
 * como academia.
 */
export function workoutLoadKind(w: { name: string; sportType: string }): "FOOTBALL" | "GYM" | "OTHER" {
  if (w.sportType === "Soccer") return "FOOTBALL"
  if (w.sportType === "WeightTraining" || /funcional|functional/i.test(w.name)) return "GYM"
  return "OTHER"
}

/**
 * Treinos do Apple Watch que não são uma sessão registrada no app, como itens
 * de carga (RPE estimado pela FC). Recuperação ativa fica fora da carga: conta
 * na meta de recuperação (lib/active-recovery.ts). Usado pelo Painel e pelos
 * Resumos semanais, para as duas telas somarem a mesma carga.
 */
export function importedLoads<W extends WeekWorkout & { durationSec: number; avgHr: number | null }>(
  workouts: W[],
  completed: WeekSession[],
  maxHr: number
) {
  return workouts
    .filter((w) => !isRecoveryWorkout(w, maxHr))
    .filter((w) => !isLogged(w, completed.filter((s) => dayKey(s.date) === dayKey(w.start))))
    .map((w) => ({
      date: w.start,
      kind: workoutLoadKind(w),
      durationMin: Math.round(w.durationSec / 60),
      rpe: estimateRpe(w.avgHr, maxHr),
    }))
}
