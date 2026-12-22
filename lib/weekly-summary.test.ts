/* Testes das regras do resumo semanal: npm test */
import assert from "node:assert/strict"
import { test } from "node:test"

import { addDays, weekdayShortOf } from "./dates"
import { buildWeekReport, scoreVerdict, weekPillars, weekScore, type WeekFacts } from "./weekly-summary"

const START = "2026-12-14"

type Overrides = { [K in keyof WeekFacts]?: WeekFacts[K] extends unknown[] ? WeekFacts[K] : Partial<WeekFacts[K]> }

/** Semana boa e completa; cada teste muda só o que interessa. */
function week(over: Overrides = {}): WeekFacts {
  const base: WeekFacts = {
    start: START,
    end: addDays(START, 6),
    firstName: "Ana",
    days: Array.from({ length: 7 }, (_, i) => ({
      key: addDays(START, i),
      day: weekdayShortOf(addDays(START, i)),
      gym: i % 2 ? 0 : 400,
      football: i === 5 ? 500 : 0,
      other: 0,
      title: "Treino",
      done: true,
      missed: false,
      sleepMin: 460,
      readiness: 75,
    })),
    load: { total: 2100, prev: 2000, acwr: 1.05, calibrating: false, chronic: 2000, monotony: 1.2, weeks: [] },
    training: {
      sessions: 5, trainingDays: 5, missed: 0, hasPlan: true, minutes: 330, prevMinutes: 320, games: 1, gameMinutes: 80,
      volumeKg: 12000, prevVolumeKg: 11900, distanceKm: 7, kcal: 2500, maxHr: 185, streakWeeks: 1,
    },
    prs: [],
    lifts: [],
    sleep: { nights: 7, avg: 460, prevAvg: 455, target: 450, shortNights: 0 },
    body: { hrv: 65, hrvPrev: 64, hrvStatus: "normal", rhr: 53, rhrPrev: 53 },
    water: { logged: 7, reached: 6, avgMl: 3400 },
    recovery: { done: 80, goal: 80 },
    checkIns: 7,
    weight: null,
    patterns: { sleepHrv: null, gameRhr: null, gameSleep: null },
  }
  const out = { ...base } as Record<string, unknown>
  for (const [k, v] of Object.entries(over)) {
    const b = base[k as keyof WeekFacts]
    out[k] = b && typeof b === "object" && !Array.isArray(b) ? { ...b, ...(v as object) } : v
  }
  return out as WeekFacts
}
const keys = (list: { key: string }[]) => list.map((i) => i.key)

test("semana boa: nota alta, sem perdas e com 3 missões", () => {
  const r = buildWeekReport(week())
  assert.ok(r.score! >= 85)
  assert.equal(r.verdict, "Semana Prime")
  assert.deepEqual(r.losses, [])
  assert.equal(r.wins[0].key, "plan")
  assert.equal(r.missions.length, 3)
})

test("carga acima de 1,5: vira a perda principal, a manchete e a missão", () => {
  const r = buildWeekReport(week({ load: { acwr: 1.8, total: 3600 }, prs: [{ name: "Supino reto", loadKg: 80, reps: 6, e1rm: 96, before: 90 }] }))
  assert.equal(r.losses[0].key, "overload")
  assert.deepEqual(r.headline, ["Você acelerou.", "Agora, controle."])
  assert.equal(r.missions[0].key, "load")
  // Não pede mais carga a quem precisa segurar.
  assert.ok(!keys(r.missions).includes("lift"))
})

test("carga calibrando não entra na nota nem vira perda", () => {
  const f = week({ load: { acwr: 2.5, calibrating: true } })
  assert.equal(weekPillars(f).find((p) => p.key === "load")!.score, null)
  const r = buildWeekReport(f)
  assert.ok(!keys(r.losses).includes("overload"))
  assert.ok(r.score !== null)
})

test("sono curto: perda, missão e puxão de orelha do treinador", () => {
  const r = buildWeekReport(week({ sleep: { avg: 380, shortNights: 3 } }))
  assert.equal(r.losses[0].key, "sleep")
  assert.equal(r.losses[0].figure, "−70 min")
  assert.equal(r.missions[0].title, "Dormir 7h30 em 5 das 7 noites")
  assert.match(r.coach[1], /dorme como quem não é/)
  assert.ok(!keys(r.wins).includes("sleep"))
})

test("recorde aparece primeiro e pede uma repetição a mais", () => {
  const r = buildWeekReport(week({ prs: [{ name: "Supino reto", loadKg: 80, reps: 6, e1rm: 96, before: 90 }] }))
  assert.equal(r.wins[0].figure, "80 kg × 6")
  assert.deepEqual(r.headline, ["Semana de", "recorde."])
  assert.ok(r.missions.some((m) => m.title === "Supino reto: 80 kg × 7"))
})

test("sem dados do relógio: diz que falta, não inventa nota", () => {
  const f = week({
    load: { acwr: null, calibrating: true },
    sleep: { nights: 0, avg: null, prevAvg: null },
    body: { hrv: null, hrvPrev: null, hrvStatus: null, rhr: null, rhrPrev: null },
    water: { logged: 0, reached: 0, avgMl: null },
    recovery: { done: 0 },
  })
  assert.equal(weekScore(weekPillars(f)), null)
  const r = buildWeekReport(f)
  assert.equal(r.verdict, scoreVerdict(null))
  assert.ok(!keys(r.losses).includes("water"))
  assert.ok(!keys(r.losses).includes("sleep"))
})

test("semana sem treino: sem elogio de treino e sem quebrar", () => {
  const r = buildWeekReport(week({
    training: { sessions: 0, trainingDays: 0, missed: 0, hasPlan: false, minutes: 0, games: 0, gameMinutes: 0, volumeKg: 0 },
    load: { total: 0, acwr: 0 },
  }))
  assert.deepEqual(r.headline, ["O corpo parou.", "O plano continua."])
  assert.equal(r.coach.length, 2)
  assert.ok(r.missions.length > 0)
  assert.equal(r.missions[0].key, "plan")
})

test("aprendizado só quando a diferença é relevante", () => {
  const small = week({ patterns: { sleepHrv: { a: 61, b: 60, nA: 10, nB: 10 }, gameRhr: { a: 54, b: 53, nA: 8, nB: 40 }, gameSleep: null } })
  assert.ok(!keys(buildWeekReport(small).learnings).some((k) => k === "sleep-hrv" || k === "game-rhr"))
  const big = week({ patterns: { sleepHrv: { a: 70, b: 60, nA: 10, nB: 10 }, gameRhr: { a: 57, b: 53, nA: 8, nB: 40 }, gameSleep: null } })
  assert.deepEqual(keys(buildWeekReport(big).learnings).slice(0, 2), ["sleep-hrv", "game-rhr"])
})
