/* Testes da matemática da Prontidão: npm test */
import assert from "node:assert/strict"
import { test } from "node:test"

import { addDays } from "./dates"
import {
  decideDay,
  hrvTrend,
  hrvValue,
  loadSignals,
  readinessScore,
  rhrStatus,
  sleepStatus,
  sleepValue,
  weekLoad,
  type DayInputs,
  type DayValue,
} from "./readiness"

const TODAY = "2026-12-17"

/** Série diária de `days` dias terminando ontem, com `f(i)` (i = 0 é o mais antigo). */
function history(days: number, f: (i: number) => number, endKey = addDays(TODAY, -1)): DayValue[] {
  return Array.from({ length: days }, (_, i) => ({ key: addDays(endKey, i - days + 1), value: f(i) }))
}
const wobble = (center: number, amp: number) => (i: number) => center + (i % 2 ? amp : -amp)

test("VFC: calibrando com menos de 10 dias", () => {
  const t = hrvTrend(history(9, () => 60), TODAY)
  assert.equal(t.status, "calibrating")
  assert.equal(hrvValue(t), null)
})

test("VFC: semana no normal fica no normal e vale ~0,75", () => {
  const t = hrvTrend([...history(40, wobble(60, 5)), { key: TODAY, value: 60 }], TODAY)
  assert.equal(t.status, "normal")
  assert.ok(Math.abs(t.normal!.mean - 60) < 1)
  assert.ok(Math.abs(hrvValue(t)! - 0.75) < 0.05)
})

test("VFC: 7 dias bem abaixo ficam 'low'; um dia muito baixo é queda aguda", () => {
  const base = history(40, wobble(60, 5), addDays(TODAY, -7))
  const week = history(6, () => 45)
  const t = hrvTrend([...base, ...week, { key: TODAY, value: 30 }], TODAY)
  assert.equal(t.status, "low")
  assert.equal(t.acuteDrop, true)
  assert.ok(hrvValue(t)! < 0.5)
})

test("VFC: precisa de 3 leituras na semana para a tendência", () => {
  const t = hrvTrend([...history(30, wobble(60, 5), addDays(TODAY, -7)), { key: TODAY, value: 58 }], TODAY)
  assert.equal(t.status, "insufficient")
})

test("FC de repouso: +5 bpm acima da média é alerta", () => {
  const s = rhrStatus([...history(30, wobble(55, 1)), { key: TODAY, value: 60 }], TODAY)
  assert.equal(s.elevated, true)
  assert.ok(Math.abs(s.delta! - 5) < 0.1)
})

test("Sono: meta é a média pessoal com piso de 7h", () => {
  const short = sleepStatus(history(20, () => 6 * 60), TODAY)
  assert.equal(short.target, 7 * 60)
  const long = sleepStatus([...history(20, () => 8.5 * 60), { key: TODAY, value: 8.5 * 60 }], TODAY)
  assert.equal(long.target, 510)
  assert.equal(long.ratio, 1)
  assert.ok(Math.abs(sleepValue(long, 85)! - 0.75) < 1e-9)
})

test("Sono: sem noites suficientes a meta é 8h", () => {
  assert.equal(sleepStatus(history(3, () => 420), TODAY).target, 480)
})

test("Nota: dia todo no normal vale ~75 e a confiança segue os sinais", () => {
  const full = readinessScore({ hrv: 0.75, rhr: 0.75, sleep: 0.75, energy: 0.75, soreness: 0.75 })
  assert.equal(full.score, 75)
  assert.equal(full.confidence.level, "high")
  const checkInOnly = readinessScore({ energy: 0.9, soreness: 0.8 })
  assert.equal(checkInOnly.confidence.level, "low")
  assert.deepEqual(readinessScore({}).score, null)
})

test("Carga: monotonia é média ÷ desvio da semana", () => {
  const w = weekLoad([300, 0, 300, 0, 300, 0, 300])
  assert.equal(w.total, 1200)
  // média 171,4; desvio 148,5 → monotonia 1,15
  assert.ok(Math.abs(w.monotony! - 1.155) < 0.01)
  assert.equal(weekLoad([0, 0, 0, 0, 0, 0, 0]).monotony, null)
  assert.ok(weekLoad([300, 300, 300, 300, 300, 300, 250]).monotony! > 2)
})

test("Carga: treino de ontem bem acima da média é pesado", () => {
  const loads = new Map<string, number>()
  for (let i = 2; i <= 28; i += 2) loads.set(addDays(TODAY, -i), 300)
  loads.set(addDays(TODAY, -1), 600)
  const l = loadSignals(loads, TODAY)
  assert.equal(l.heavyYesterday, true)
})

const normalDay = (): DayInputs => {
  const hrv = hrvTrend([...history(40, wobble(60, 5)), { key: TODAY, value: 60 }], TODAY)
  return {
    score: 75,
    hrv,
    rhr: rhrStatus([...history(30, wobble(55, 1)), { key: TODAY, value: 55 }], TODAY),
    sleep: sleepStatus([...history(20, () => 480), { key: TODAY, value: 480 }], TODAY),
    poorNightsStreak: false,
    energy: 3,
    soreness: 2,
    acwr: 1.1,
    acwrCalibrating: false,
    load: loadSignals(new Map(), TODAY),
    hoursSinceFootball: null,
  }
}

test("Veredito: dia normal é treinar forte", () => {
  const d = decideDay(normalDay())
  assert.equal(d.level, "hard")
  assert.equal(d.reasons.length, 0)
})

test("Veredito: um sinal sozinho baixa para leve", () => {
  const d = decideDay({ ...normalDay(), soreness: 5 })
  assert.equal(d.level, "easy")
  assert.equal(d.reasons[0].key, "soreness")
})

test("Veredito: VFC baixa e FC alta juntas pedem descanso", () => {
  const i = normalDay()
  const d = decideDay({
    ...i,
    hrv: { ...i.hrv, status: "low" },
    rhr: { ...i.rhr, delta: 6, elevated: true },
  })
  assert.equal(d.level, "rest")
  assert.equal(d.reasons[0].key, "hrv-rhr")
})

test("Veredito: jogo há menos de 48h pede leve; ACWR calibrando não conta", () => {
  assert.equal(decideDay({ ...normalDay(), hoursSinceFootball: 20 }).level, "easy")
  assert.equal(decideDay({ ...normalDay(), acwr: 1.8, acwrCalibrating: true }).level, "hard")
  assert.equal(decideDay({ ...normalDay(), acwr: 1.8 }).level, "easy")
})

test("Veredito: sem nota e sem motivos fica sem veredito", () => {
  assert.equal(decideDay({ ...normalDay(), score: null }).level, null)
})

test("Veredito: ACWR alto somado a futebol há menos de 48h pede descanso (caso real do Painel)", () => {
  const d = decideDay({ ...normalDay(), score: 91, acwr: 1.96, hoursSinceFootball: 22 })
  assert.equal(d.level, "rest")
  assert.equal(d.reasons[0].key, "acwr-football")
})

test("Sono: dívida é o saldo da semana; noites acima da meta compensam", () => {
  const nights = [...history(20, () => 480), ...history(6, (i) => (i % 2 ? 540 : 420)), { key: TODAY, value: 480 }]
  // as 6 noites recentes substituem as últimas da série antiga
  const byKey = new Map(nights.map((n) => [n.key, n.value]))
  const s = sleepStatus([...byKey].map(([key, value]) => ({ key, value })), TODAY)
  assert.equal(s.debt7, 0)
  const short = sleepStatus([...history(20, () => 480), { key: TODAY, value: 360 }], TODAY)
  assert.equal(short.debt7, 120)
})
