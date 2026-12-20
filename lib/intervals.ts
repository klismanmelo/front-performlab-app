/*
 * Treinos intervalados com timer (ex.: resistência vai e volta 10 m).
 *
 * O protocolo fica no código, não no banco: vale para todas as contas na hora,
 * sem migração, e os apps do iPhone e do Apple Watch têm uma cópia igual para
 * funcionar sem internet (ios/Shared/IntervalProtocol.swift). Mudou um
 * protocolo aqui? Mude lá também.
 *
 * Um round é a sequência de blocos (corre X s, descansa Y s). O descanso do
 * último bloco do último round não existe: o treino acaba no último tiro.
 */

export type IntervalBlock = { workSec: number; restSec: number }

export type IntervalProtocol = {
  slug: string
  /** Nome da sessão salva e do cartão na tela de treino. */
  name: string
  /** Exercício do catálogo onde cada tiro vira uma série (lib/exercises/defaults.ts). */
  exerciseSlug: string
  /** O que fazer em cada tiro. */
  drill: string
  rounds: number
  blocks: IntervalBlock[]
  /** Contagem antes do primeiro tiro, para chegar no cone. */
  prepSec: number
}

export const INTERVAL_PROTOCOLS: IntervalProtocol[] = [
  {
    slug: "vai-e-volta-10m",
    name: "Resistência · vai e volta 10 m",
    exerciseSlug: "vai-e-volta-10m",
    drill: "Corra o mais rápido que puder até o cone a 10 m, toque na barra e volte. Repita até o fim do tempo.",
    rounds: 6,
    blocks: [
      { workSec: 10, restSec: 10 },
      { workSec: 20, restSec: 20 },
      { workSec: 30, restSec: 120 },
    ],
    prepSec: 10,
  },
]

export function findIntervalProtocol(slug: string) {
  return INTERVAL_PROTOCOLS.find((p) => p.slug === slug) ?? null
}

export type IntervalPhase = {
  kind: "prep" | "work" | "rest"
  /** Round (1…rounds); 0 na preparação. */
  round: number
  /** Bloco dentro do round (0…blocks-1). */
  block: number
  /** Início e duração em segundos desde o "Começar". */
  start: number
  duration: number
}

/** Todas as fases do treino, em ordem, com o início de cada uma. */
export function intervalTimeline(p: IntervalProtocol): IntervalPhase[] {
  const phases: IntervalPhase[] = []
  let t = 0
  if (p.prepSec > 0) {
    phases.push({ kind: "prep", round: 0, block: 0, start: 0, duration: p.prepSec })
    t = p.prepSec
  }
  for (let round = 1; round <= p.rounds; round++) {
    p.blocks.forEach((b, block) => {
      phases.push({ kind: "work", round, block, start: t, duration: b.workSec })
      t += b.workSec
      const last = round === p.rounds && block === p.blocks.length - 1
      if (!last && b.restSec > 0) {
        phases.push({ kind: "rest", round, block, start: t, duration: b.restSec })
        t += b.restSec
      }
    })
  }
  return phases
}

/** Duração total em segundos (com a preparação). */
export function intervalTotalSec(p: IntervalProtocol) {
  const phases = intervalTimeline(p)
  const last = phases[phases.length - 1]
  return last ? last.start + last.duration : 0
}

/** Segundos correndo num round e no treino todo. */
export function intervalWorkSec(p: IntervalProtocol) {
  const perRound = p.blocks.reduce((a, b) => a + b.workSec, 0)
  return { perRound, total: perRound * p.rounds }
}

/** "10/10 · 20/20 · 30/120": corre/descansa de cada bloco. */
export function intervalBlocksLabel(p: IntervalProtocol) {
  return p.blocks.map((b) => `${b.workSec}/${b.restSec}`).join(" · ")
}

/** "6 rounds · ~21 min": para o cartão da tela de treino. */
export function intervalSummary(p: IntervalProtocol) {
  const min = Math.round(intervalTotalSec(p) / 60)
  return `${p.rounds} rounds · ${intervalBlocksLabel(p)} · ~${min} min`
}

/**
 * Fase em andamento depois de `elapsed` segundos. Depois do fim, `done` vem
 * true e a fase é a última.
 */
export function intervalPhaseAt(timeline: IntervalPhase[], elapsed: number) {
  for (let i = 0; i < timeline.length; i++) {
    const ph = timeline[i]
    if (elapsed < ph.start + ph.duration) {
      return { index: i, phase: ph, remaining: ph.start + ph.duration - Math.max(elapsed, ph.start), done: false }
    }
  }
  const index = timeline.length - 1
  return { index, phase: timeline[index], remaining: 0, done: true }
}

/**
 * Tiros feitos até `elapsed` segundos: os completos com a duração cheia e o
 * que estava em andamento com o que deu tempo de correr. É o que vira as
 * séries da sessão (um tiro = uma série, em segundos).
 */
export function intervalWorkDone(timeline: IntervalPhase[], elapsed: number) {
  const out: { round: number; block: number; workSec: number }[] = []
  for (const ph of timeline) {
    if (ph.kind !== "work" || elapsed <= ph.start) continue
    const sec = Math.min(ph.duration, Math.floor(elapsed - ph.start))
    if (sec > 0) out.push({ round: ph.round, block: ph.block, workSec: sec })
  }
  return out
}

/** Rounds completos (todos os tiros do round com a duração cheia). */
export function roundsCompleted(p: IntervalProtocol, work: { round: number; block: number; workSec: number }[]) {
  let rounds = 0
  for (let round = 1; round <= p.rounds; round++) {
    const full = p.blocks.every((b, block) => work.some((w) => w.round === round && w.block === block && w.workSec >= b.workSec))
    if (!full) break
    rounds = round
  }
  return rounds
}

/** Nota automática da sessão: "6 de 6 rounds · 10/10 · 20/20 · 30/120". */
export function intervalNote(p: IntervalProtocol, rounds: number) {
  return `${rounds} de ${p.rounds} rounds · ${intervalBlocksLabel(p)}`
}
