/* Testes do timer intervalado: npm test */
import assert from "node:assert/strict"
import { test } from "node:test"

import {
  findIntervalProtocol,
  intervalPhaseAt,
  intervalSummary,
  intervalTimeline,
  intervalTotalSec,
  intervalWorkDone,
  intervalWorkSec,
  roundsCompleted,
} from "./intervals"

const p = findIntervalProtocol("vai-e-volta-10m")!

test("o vai e volta tem 6 rounds de 10/10, 20/20 e 30/120", () => {
  assert.equal(p.rounds, 6)
  assert.deepEqual(intervalWorkSec(p), { perRound: 60, total: 360 })
})

test("a linha do tempo não tem o descanso depois do último tiro", () => {
  const t = intervalTimeline(p)
  // preparação + 6 rounds × (3 tiros + 3 descansos) − o último descanso
  assert.equal(t.length, 1 + 6 * 6 - 1)
  assert.equal(t[t.length - 1].kind, "work")
  assert.equal(t[t.length - 1].round, 6)
  // 10 s de preparação + 6 × 210 s − 120 s do último descanso
  assert.equal(intervalTotalSec(p), 10 + 6 * 210 - 120)
  assert.equal(intervalSummary(p), "6 rounds · 10/10 · 20/20 · 30/120 · ~19 min")
})

test("fase em andamento e tempo que falta", () => {
  const t = intervalTimeline(p)
  assert.deepEqual(
    { kind: intervalPhaseAt(t, 0).phase.kind, remaining: intervalPhaseAt(t, 0).remaining },
    { kind: "prep", remaining: 10 }
  )
  const a = intervalPhaseAt(t, 12)
  assert.equal(a.phase.kind, "work")
  assert.equal(a.phase.round, 1)
  assert.equal(a.remaining, 8)
  // 10 prep + 10 + 10 + 20 + 20 + 30 = 100: começa o descanso longo do round 1
  const b = intervalPhaseAt(t, 100)
  assert.equal(b.phase.kind, "rest")
  assert.equal(b.phase.duration, 120)
  assert.equal(intervalPhaseAt(t, 10_000).done, true)
})

test("tiros feitos e rounds completos ao parar no meio", () => {
  const t = intervalTimeline(p)
  // Para no meio do tiro de 20 s do round 2 (round 2 começa em 10 + 210 = 220).
  const work = intervalWorkDone(t, 220 + 10 + 10 + 5)
  assert.deepEqual(
    work.map((w) => w.workSec),
    [10, 20, 30, 10, 5]
  )
  assert.equal(roundsCompleted(p, work), 1)
  const all = intervalWorkDone(t, intervalTotalSec(p))
  assert.equal(all.length, 18)
  assert.equal(roundsCompleted(p, all), 6)
})
