/**
 * Gera um JSON no formato do Health Auto Export (resumo diário) com N dias de
 * sono, VFC, FC de repouso, VO2máx e peso, e envia para /api/health/import.
 * Serve para testar a importação sem o iPhone.
 *
 *   npx tsx scripts/health-sample.mts                 # 35 dias para http://localhost:3000
 *   npx tsx scripts/health-sample.mts --days 10 --url http://192.168.0.10:3000
 *   npx tsx scripts/health-sample.mts --print > amostra.json   # só gera o arquivo
 *
 * As 3 últimas noites saem ruins e a FC de repouso de hoje sai alta, para ver
 * os alertas do Painel. Os números são inventados.
 */
import "dotenv/config"

const args = process.argv.slice(2)
const arg = (name: string) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : undefined
}
const days = Number(arg("days") ?? 35)
const url = arg("url") ?? "http://localhost:3000"

const pad = (n: number) => String(n).padStart(2, "0")
/** "2026-12-11 23:10:00 -0300" no fuso de São Paulo. */
const fmt = (d: Date) => {
  const local = new Date(d.getTime() - 3 * 3600_000)
  return `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())} ${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}:00 -0300`
}
let seed = 42
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const around = (v: number, spread: number) => v + (rand() - 0.5) * 2 * spread

const sleep: Record<string, unknown>[] = []
const hrv: Record<string, unknown>[] = []
const rhr: Record<string, unknown>[] = []
const vo2: Record<string, unknown>[] = []
const weight: Record<string, unknown>[] = []

const todayLocal = new Date(Date.now() - 3 * 3600_000)
todayLocal.setUTCHours(0, 0, 0, 0)
for (let i = days - 1; i >= 0; i--) {
  const wakeDay = new Date(todayLocal.getTime() - i * 86400_000) // meia-noite local, guardada em UTC "deslocado"
  const poor = i <= 2
  const total = poor ? around(5.4, 0.3) : around(7.4, 0.6)
  const deep = total * around(0.17, 0.03)
  const rem = total * around(0.23, 0.03)
  const core = total - deep - rem
  const awake = poor ? around(0.9, 0.2) : around(0.35, 0.1)
  const inBed = total + awake
  const end = new Date(wakeDay.getTime() + 3 * 3600_000 + around(6.6, 0.4) * 3600_000) // UTC real
  const start = new Date(end.getTime() - inBed * 3600_000)
  const day = fmt(new Date(wakeDay.getTime() + 3 * 3600_000))
  const r = (n: number) => Math.round(n * 1000) / 1000
  sleep.push({
    date: day,
    totalSleep: r(total), asleep: 0, core: r(core), deep: r(deep), rem: r(rem), awake: r(awake),
    inBed: r(inBed), sleepStart: fmt(start), sleepEnd: fmt(end), inBedStart: fmt(start), inBedEnd: fmt(end),
    source: "AutoSleep|Apple Watch",
  })
  hrv.push({ date: day, qty: Math.round(i === 0 ? 41 : around(62, 8)), source: "Apple Watch" })
  rhr.push({ date: day, qty: Math.round(i === 0 ? 58 : around(51, 1.5)), source: "Apple Watch" })
  if (i % 7 === 0) vo2.push({ date: day, qty: Math.round(around(52, 0.5) * 10) / 10, source: "Apple Watch" })
  if (i % 3 === 0) weight.push({ date: day, qty: Math.round(around(74.5, 0.6) * 10) / 10, source: "Balança" })
}

const payload = {
  data: {
    metrics: [
      { name: "sleep_analysis", units: "hr", data: sleep },
      { name: "heart_rate_variability", units: "ms", data: hrv },
      { name: "resting_heart_rate", units: "count/min", data: rhr },
      { name: "vo2_max", units: "ml/(kg·min)", data: vo2 },
      { name: "weight_body_mass", units: "kg", data: weight },
      { name: "step_count", units: "count", data: [] },
    ],
  },
}

if (args.includes("--print")) {
  console.log(JSON.stringify(payload, null, 2))
} else {
  const token = process.env.HEALTH_IMPORT_TOKEN
  if (!token) throw new Error("Defina HEALTH_IMPORT_TOKEN no .env")
  const res = await fetch(`${url}/api/health/import`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  })
  console.log(res.status, await res.json())
}
