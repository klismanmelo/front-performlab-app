/* Testes da recuperação ativa: npm test */
import assert from "node:assert/strict"
import { test } from "node:test"

import {
  BASE_GOAL_MIN,
  daySuggestion,
  goalReasonText,
  isLightWalk,
  isRecoveryWorkout,
  MAX_GOAL_MIN,
  readMobilityLog,
  weeklyGoal,
  type SuggestionInputs,
} from "./active-recovery"

const noLoad = { games: 0, heavyDays: 0, sleepDebt: false, acwr: null, acwrCalibrating: false }

test("conta yoga, flexibilidade e nomes antigos importados como Workout", () => {
  assert.equal(isRecoveryWorkout({ name: "Yoga", sportType: "Yoga" }, 190), true)
  assert.equal(isRecoveryWorkout({ name: "Flexibilidade", sportType: "Flexibility" }, 190), true)
  assert.equal(isRecoveryWorkout({ name: "Desaquecimento", sportType: "Workout" }, 190), true)
  assert.equal(isRecoveryWorkout({ name: "Ioga", sportType: "Workout" }, 190), true)
  assert.equal(isRecoveryWorkout({ name: "Futebol", sportType: "Soccer" }, 190), false)
  assert.equal(isRecoveryWorkout({ name: "Treinamento Funcional", sportType: "Workout" }, 190), false)
})

test("caminhada só conta quando é leve", () => {
  assert.equal(isLightWalk({ name: "Caminhada", sportType: "Walk", avgHr: 100 }, 190), true)
  assert.equal(isLightWalk({ name: "Caminhada", sportType: "Walk", avgHr: 130 }, 190), false)
  assert.equal(isLightWalk({ name: "Caminhada", sportType: "Walk", avgHr: null }, 190), true)
  assert.equal(isLightWalk({ name: "Corrida", sportType: "Run", avgHr: 100 }, 190), false)
})

test("meta: 60 min sem desgaste", () => {
  const g = weeklyGoal(noLoad)
  assert.equal(g.goal, BASE_GOAL_MIN)
  assert.equal(goalReasonText(g.parts, g.goal), null)
})

test("meta sobe com jogos, treino pesado, sono e carga", () => {
  const g = weeklyGoal({ games: 2, heavyDays: 1, sleepDebt: true, acwr: 1.4, acwrCalibrating: false })
  assert.equal(g.goal, 60 + 40 + 15 + 15 + 15)
  assert.equal(goalReasonText(g.parts, g.goal), "+85 min: 2 jogos, 1 treino pesado, dívida de sono e carga subindo rápido")
})

test("meta: ACWR calibrando não conta e há teto", () => {
  assert.equal(weeklyGoal({ ...noLoad, acwr: 1.6, acwrCalibrating: true }).goal, BASE_GOAL_MIN)
  assert.equal(weeklyGoal({ ...noLoad, games: 7, heavyDays: 3 }).goal, MAX_GOAL_MIN)
})

const quiet: SuggestionInputs = {
  doneToday: 0,
  missingWeek: 0,
  gameToday: false,
  hoursSinceFootball: null,
  heavyYesterday: false,
  dayLevel: "hard",
  sleepIssue: false,
}

test("sugestão: feito hoje vem primeiro; dia de jogo evita estático longo", () => {
  assert.equal(daySuggestion({ ...quiet, doneToday: 15, gameToday: true })?.key, "done")
  assert.equal(daySuggestion({ ...quiet, gameToday: true, hoursSinceFootball: 20 })?.key, "game")
})

test("sugestão: pós-jogo, descanso, treino pesado, sono e o que falta", () => {
  assert.equal(daySuggestion({ ...quiet, hoursSinceFootball: 20 })?.key, "post-game")
  assert.equal(daySuggestion({ ...quiet, hoursSinceFootball: 60, dayLevel: "rest" })?.key, "rest")
  assert.equal(daySuggestion({ ...quiet, heavyYesterday: true })?.key, "heavy")
  assert.equal(daySuggestion({ ...quiet, sleepIssue: true })?.key, "sleep")
  assert.equal(daySuggestion({ ...quiet, missingWeek: 30 })?.key, "week")
  assert.equal(daySuggestion(quiet), null)
})

test("registro manual: ignora entradas inválidas", () => {
  const log = readMobilityLog({
    mobilityLog: [
      { id: "a", min: 15, kind: "yoga", at: "2026-12-18T22:00:00Z" },
      { id: "b", min: 10, kind: "corrida", at: "2026-12-18T22:00:00Z" },
      { id: "c", min: "10", kind: "yoga", at: "2026-12-18T22:00:00Z" },
    ],
  })
  assert.deepEqual(log.map((e) => e.id), ["a"])
  assert.deepEqual(readMobilityLog(null), [])
})
