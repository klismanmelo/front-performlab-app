/* Testes da separação da VFC da noite: npm test */
import assert from "node:assert/strict"
import { test } from "node:test"

import { nightHrvKey, type WallTime } from "./health-night"

/** "2026-12-17 01:00:00" em São Paulo (−03:00). */
const at = (local: string): WallTime => ({ instant: new Date(`${local.replace(" ", "T")}-03:00`), local })
const sleep = { sleepStart: new Date("2026-12-16T23:00:00-03:00"), sleepEnd: new Date("2026-12-17T06:30:00-03:00") }
const withSleep = (key: string) => (key === "2026-12-17" ? sleep : null)
const noSleep = () => null

test("com o sono no envio, vale a janela do sono ± 30 min", () => {
  assert.equal(nightHrvKey(at("2026-12-17 01:00:00"), withSleep), "2026-12-17")
  assert.equal(nightHrvKey(at("2026-12-16 22:40:00"), withSleep), "2026-12-17")
  assert.equal(nightHrvKey(at("2026-12-17 06:50:00"), withSleep), "2026-12-17")
  assert.equal(nightHrvKey(at("2026-12-17 08:00:00"), withSleep), null)
  assert.equal(nightHrvKey(at("2026-12-17 15:00:00"), withSleep), null)
})

test("sem o sono, vale das 21h às 10h, na noite que acaba de manhã", () => {
  assert.equal(nightHrvKey(at("2026-12-16 23:30:00"), noSleep), "2026-12-17")
  assert.equal(nightHrvKey(at("2026-12-17 09:59:00"), noSleep), "2026-12-17")
  assert.equal(nightHrvKey(at("2026-12-17 10:00:00"), noSleep), null)
  assert.equal(nightHrvKey(at("2026-12-17 20:59:00"), noSleep), null)
})
