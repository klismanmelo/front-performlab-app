/*
 * Sprints e arrancadas a partir da velocidade segundo a segundo do GPS
 * (stream velocity_smooth do Strava, em m/s). Só cálculo: nada vai ao banco.
 *
 * Sprint: o limite acompanha o atleta. É 80% do pico do jogo (a maior
 * velocidade mantida por 2 s, para um pico isolado do GPS não puxar o limite),
 * nunca abaixo de 18 km/h. Quem chega a 25 km/h tem o limite em 20 km/h, como
 * antes; quem chega a 22 km/h passa a contar a partir de 18 km/h.
 *
 * Arrancada: ganho de velocidade de pelo menos 2 m/s² (≈ 7 km/h a mais em um
 * segundo). Conta a mudança de ritmo mesmo quando o espaço do campo não deixa
 * chegar à velocidade de sprint.
 *
 * Gravação que não acompanhou o atleta (celular parado no banco, relógio sem
 * GPS ou sem sinal): pontos com buracos grandes na maior parte do tempo, ou
 * velocidade média de quem quase não saiu do lugar (abaixo de 1,8 km/h; num
 * jogo de verdade fica entre 4 e 8 km/h). Aí sprints e arrancadas ficam
 * vazios (—) em vez de mostrar um 0 enganoso.
 */

export const SPRINT_FLOOR_KMH = 18
export const SPRINT_SHARE_OF_PEAK = 0.8
export const ACCEL_MS2 = 2

/** Tempo mínimo acima do limite para valer como sprint. */
const SPRINT_MIN_SEC = 2
/** Um novo esforço só conta depois desse tempo (ruído do GPS não conta duas vezes). */
const EFFORT_GAP_SEC = 3
/** Janela usada para o pico: velocidade mantida por esse tempo. */
const PEAK_WINDOW_SEC = 2
/** Entre dois pontos, acima disso o GPS perdeu o trecho. */
const MAX_SAMPLE_GAP_SEC = 10
/** Fração mínima do tempo com pontos próximos para a gravação valer. */
const MIN_COVERAGE = 0.5
/** Velocidade média mínima (m/s) para a gravação ter seguido o atleta. */
const MIN_AVG_SPEED = 0.5

export type EffortAnalysis = {
  /** A gravação tem pontos suficientes para medir esforços curtos. */
  gpsOk: boolean
  /** Maior velocidade mantida por 2 s, em km/h. */
  peakKmh: number | null
  /** Limite de sprint usado neste jogo, em km/h. */
  sprintKmh: number | null
  sprints: number | null
  accelerations: number | null
}

const round1 = (n: number) => Math.round(n * 10) / 10

/** Fração do tempo da atividade coberta por pontos com no máximo 10 s entre eles. */
export function gpsCoverage(time: number[]) {
  if (time.length < 2) return 0
  const span = time[time.length - 1] - time[0]
  if (span <= 0) return 0
  let covered = 0
  for (let i = 1; i < time.length; i++) {
    const dt = time[i] - time[i - 1]
    if (dt > 0 && dt <= MAX_SAMPLE_GAP_SEC) covered += dt
  }
  return covered / span
}

/** Velocidade média (m/s) nos trechos com pontos próximos. */
export function averageSpeed(speed: number[], time: number[]) {
  let dist = 0
  let covered = 0
  for (let i = 1; i < speed.length; i++) {
    const dt = time[i] - time[i - 1]
    if (dt > 0 && dt <= MAX_SAMPLE_GAP_SEC) {
      dist += ((speed[i] + speed[i - 1]) / 2) * dt
      covered += dt
    }
  }
  return covered ? dist / covered : 0
}

/** Maior velocidade (m/s) mantida por pelo menos 2 s seguidos. */
export function sustainedPeak(speed: number[], time: number[]) {
  let peak = 0
  for (let i = 0; i < speed.length; i++) {
    let min = speed[i]
    let j = i
    while (j + 1 < speed.length && time[j + 1] - time[j] <= MAX_SAMPLE_GAP_SEC && time[j + 1] - time[i] <= PEAK_WINDOW_SEC) {
      j++
      min = Math.min(min, speed[j])
    }
    if (time[j] - time[i] >= PEAK_WINDOW_SEC - 1 && min > peak) peak = min
  }
  return peak
}

/** Esforços acima de `limit` (m/s) por pelo menos 2 s. */
export function countSprints(speed: number[], time: number[], limit: number) {
  let sprints = 0
  let runStart: number | null = null
  let lastEnd = -Infinity
  let counted = false
  for (let i = 0; i < speed.length; i++) {
    const t = time[i]
    // Buraco no GPS: não dá para saber o que houve no meio, recomeça.
    if (i > 0 && t - time[i - 1] > MAX_SAMPLE_GAP_SEC) {
      if (counted) lastEnd = time[i - 1]
      runStart = null
    }
    if (speed[i] >= limit) {
      if (runStart === null) {
        runStart = t
        counted = false
      }
      if (!counted && t - runStart >= SPRINT_MIN_SEC) {
        if (runStart - lastEnd >= EFFORT_GAP_SEC) sprints++
        counted = true
      }
    } else if (runStart !== null) {
      if (counted) lastEnd = t
      runStart = null
    }
  }
  return sprints
}

/** Arrancadas: trechos com aceleração ≥ 2 m/s² entre pontos com até 2 s de distância. */
export function countAccelerations(speed: number[], time: number[], threshold = ACCEL_MS2) {
  let count = 0
  let inEffort = false
  let lastEnd = -Infinity
  for (let i = 1; i < speed.length; i++) {
    const dt = time[i] - time[i - 1]
    const accel = dt > 0 && dt <= 2 ? (speed[i] - speed[i - 1]) / dt : 0
    if (accel >= threshold) {
      if (!inEffort && time[i - 1] - lastEnd >= EFFORT_GAP_SEC) count++
      inEffort = true
    } else if (inEffort) {
      inEffort = false
      lastEnd = time[i - 1]
    }
  }
  return count
}

export function analyzeSpeed(speed: number[], rawTime?: number[]): EffortAnalysis {
  const time = rawTime?.length === speed.length ? rawTime : speed.map((_, i) => i)
  if (speed.length < 2 || gpsCoverage(time) < MIN_COVERAGE || averageSpeed(speed, time) < MIN_AVG_SPEED) {
    return { gpsOk: false, peakKmh: null, sprintKmh: null, sprints: null, accelerations: null }
  }
  const peakKmh = sustainedPeak(speed, time) * 3.6
  const sprintKmh = round1(Math.max(SPRINT_FLOOR_KMH, peakKmh * SPRINT_SHARE_OF_PEAK))
  return {
    gpsOk: true,
    peakKmh: round1(peakKmh),
    sprintKmh,
    sprints: countSprints(speed, time, sprintKmh / 3.6),
    accelerations: countAccelerations(speed, time),
  }
}
