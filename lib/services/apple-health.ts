import { createHash, timingSafeEqual } from "node:crypto"
import { z } from "zod"

import type { Prisma } from "@/generated/prisma/client"
import { prisma } from "@/lib/db"
import { dateFromKey } from "@/lib/dates"
import { getCurrentAthleteId } from "./athlete"
import { nightHrvKey, wakeDayKey, type WallTime } from "@/lib/health-night"
import { mergeHealthWater } from "./water"

/**
 * Importação do Apple Health pelo app Health Auto Export (iOS).
 *
 * A automação "REST API" do app faz POST de um JSON assim:
 *   { "data": { "metrics": [ { "name": "sleep_analysis", "units": "hr", "data": [...] }, ... ] } }
 * Datas vêm como "2026-12-11 23:10:00 -0300" (hora local do iPhone + fuso).
 * Formato: https://help.healthyapps.dev/en/health-auto-export/export-format/health-metrics
 *
 * Cada dia vira uma linha em `health_daily`. A noite de sono pertence ao dia
 * em que o atleta acordou. Reenviar o mesmo período não duplica nada: o upsert
 * só sobrescreve os campos que vieram no envio.
 *
 * Quando a exportação inclui treinos ("data.workouts"), cada um vira uma linha
 * em `health_workouts`, identificada pelo UUID do Apple Health.
 * Formato: https://help.healthyapps.dev/en/health-auto-export/export-format/workouts
 */

/* --------------------------------- Token ---------------------------------- */

/**
 * Confere o token da automação (cabeçalho `Authorization: Bearer <token>`).
 * Sem HEALTH_IMPORT_TOKEN no .env a importação fica desligada.
 */
export function checkImportToken(request: Request): "ok" | "disabled" | "denied" {
  const expected = process.env.HEALTH_IMPORT_TOKEN?.trim()
  if (!expected) return "disabled"
  const header = request.headers.get("authorization") ?? ""
  const given = header.replace(/^Bearer\s+/i, "").trim() || request.headers.get("x-health-token")?.trim() || ""
  const a = createHash("sha256").update(given).digest()
  const b = createHash("sha256").update(expected).digest()
  return given && timingSafeEqual(a, b) ? "ok" : "denied"
}

/**
 * Dono dos dados que chegam pelo token global (HEALTH_IMPORT_TOKEN): a conta
 * ADMIN mais antiga, que é o atleta de antes do login. Fica assim até cada
 * usuário ter o próprio token de importação (próxima etapa do plano).
 */
export async function getImportOwnerId() {
  const owner = await prisma.user.findFirst({
    where: { role: "ADMIN" },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  })
  return owner?.id ?? null
}

/* --------------------------------- Formato --------------------------------- */

const pointSchema = z.record(z.string(), z.unknown())
const metricSchema = z.object({
  name: z.string(),
  units: z.string().optional().default(""),
  data: z.array(pointSchema).default([]),
})

export const healthExportSchema = z.object({
  data: z
    .object({
      metrics: z.array(metricSchema).default([]),
      workouts: z.array(pointSchema).default([]),
    })
    .loose(),
})

export type HealthExport = z.infer<typeof healthExportSchema>

/** Nomes que aceitamos para cada métrica (o app usa snake_case do nome em inglês). */
const METRIC_ALIASES: Record<string, Field> = {
  sleep_analysis: "sleep",
  heart_rate_variability: "hrvMs",
  heart_rate_variability_sdnn: "hrvMs",
  resting_heart_rate: "restingHr",
  vo2_max: "vo2Max",
  weight_body_mass: "weightKg",
  body_mass: "weightKg",
  weight: "weightKg",
  dietary_water: "waterMl",
  water: "waterMl",
}

type Field = "sleep" | "hrvMs" | "restingHr" | "vo2Max" | "weightKg" | "waterMl"

/* ---------------------------------- Datas ---------------------------------- */


/** Lê "2026-12-11 23:10:00 -0300" (ou ISO 8601). Guarda o instante e a hora local. */
export function parseHaeDate(value: unknown): WallTime | null {
  if (typeof value !== "string") return null
  const m = value
    .trim()
    .match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)(?:\.\d+)?\s*(Z|[+-]\d{2}:?\d{2})?$/)
  if (!m) return null
  const [, day, time, zone] = m
  const hms = time.length === 5 ? `${time}:00` : time
  const tz = !zone ? "Z" : zone === "Z" ? "Z" : zone.includes(":") ? zone : `${zone.slice(0, 3)}:${zone.slice(3)}`
  const instant = new Date(`${day}T${hms}${tz}`)
  if (Number.isNaN(instant.getTime())) return null
  return { instant, local: `${day} ${hms}` }
}

export { wakeDayKey }

const localDay = (w: WallTime) => w.local.slice(0, 10)

/* --------------------------------- Leitura --------------------------------- */

type SleepNight = {
  sleepMinutes: number
  deepMinutes: number | null
  remMinutes: number | null
  coreMinutes: number | null
  awakeMinutes: number | null
  inBedMinutes: number | null
  sleepEfficiency: number | null
  sleepStart: Date | null
  sleepEnd: Date | null
  source: string | null
}

type DayData = {
  sleep?: SleepNight
  hrv: { v: number; source: string | null }[]
  /** Leituras de VFC feitas durante o sono que termina neste dia. */
  hrvNight: number[]
  rhr: { v: number; source: string | null }[]
  vo2?: { v: number; t: number; source: string | null }
  weight?: { v: number; t: number; source: string | null }
  water: { v: number; source: string | null }[]
}

export type ParsedDay = {
  date: string
  data: Partial<Omit<Prisma.HealthDailyUncheckedCreateInput, "id" | "userId" | "date" | "sources">>
  sources: Record<string, string>
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null)
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null)
const minutes = (hours: number | null) => (hours === null ? null : Math.round(hours * 60))
const round1 = (n: number) => Math.round(n * 10) / 10

/** Converte o JSON do Health Auto Export em um registro por dia. */
export function parseHealthExport(payload: HealthExport) {
  const days = new Map<string, DayData>()
  const day = (key: string) => {
    let d = days.get(key)
    if (!d) days.set(key, (d = { hrv: [], hrvNight: [], rhr: [], water: [] }))
    return d
  }
  // Toda leitura de VFC, para separar depois as que foram feitas dormindo.
  const hrvReadings: { when: WallTime; v: number }[] = []
  const ignored = new Set<string>()
  const counts: Record<string, number> = {}

  for (const metric of payload.data.metrics) {
    const field = METRIC_ALIASES[metric.name.toLowerCase()]
    if (!field) {
      ignored.add(metric.name)
      continue
    }
    counts[metric.name] = (counts[metric.name] ?? 0) + metric.data.length
    const units = metric.units.toLowerCase()

    if (field === "sleep") {
      for (const [key, night] of parseSleep(metric.data)) {
        const d = day(key)
        // Duas noites no mesmo dia (ex.: cochilo): fica a mais longa.
        if (!d.sleep || night.sleepMinutes > d.sleep.sleepMinutes) d.sleep = night
      }
      continue
    }

    for (const point of metric.data) {
      const when = parseHaeDate(point.date)
      // Resumo diário traz "Avg"/"qty"; sem resumo cada leitura traz "qty".
      let value = num(point.qty) ?? num(point.Avg) ?? num(point.avg)
      if (!when || value === null) continue
      const source = str(point.source)
      const d = day(localDay(when))
      if (field === "hrvMs") {
        if (units === "s") value *= 1000
        if (value > 0 && value < 400) {
          d.hrv.push({ v: value, source })
          hrvReadings.push({ when, v: value })
        }
      } else if (field === "restingHr") {
        if (units.includes("/s") || units === "hz") value *= 60
        if (value >= 25 && value <= 160) d.rhr.push({ v: value, source })
      } else if (field === "vo2Max") {
        if (value > 5 && value < 100 && (!d.vo2 || when.instant.getTime() >= d.vo2.t))
          d.vo2 = { v: value, t: when.instant.getTime(), source }
      } else if (field === "weightKg") {
        if (units.startsWith("lb")) value *= 0.45359237
        else if (units === "g") value /= 1000
        else if (units === "st") value *= 6.35029318
        if (value >= 30 && value <= 250 && (!d.weight || when.instant.getTime() >= d.weight.t))
          d.weight = { v: value, t: when.instant.getTime(), source }
      } else if (field === "waterMl") {
        value *= waterFactor(units)
        if (value > 0 && value < 20_000) d.water.push({ v: value, source })
      }
    }
  }

  // VFC da noite: só as leituras feitas dormindo (ver nightHrvKey).
  for (const r of hrvReadings) {
    const key = nightHrvKey(r.when, (k) => days.get(k)?.sleep ?? null)
    if (key) day(key).hrvNight.push(r.v)
  }

  const result: ParsedDay[] = []
  for (const [key, d] of [...days].sort(([a], [b]) => a.localeCompare(b))) {
    const data: ParsedDay["data"] = {}
    const sources: Record<string, string> = {}
    if (d.sleep) {
      const { source, ...night } = d.sleep
      Object.assign(data, night)
      if (source) sources.sleep = source
    }
    if (d.hrv.length) {
      data.hrvMs = round1(d.hrv.reduce((a, p) => a + p.v, 0) / d.hrv.length)
      const s = d.hrv.find((p) => p.source)?.source
      if (s) sources.hrvMs = s
    }
    if (d.hrvNight.length) {
      data.hrvNightMs = round1(d.hrvNight.reduce((a, v) => a + v, 0) / d.hrvNight.length)
      data.hrvNightCount = d.hrvNight.length
    }
    if (d.rhr.length) {
      // Normalmente um valor por dia; se vierem vários, fica o último (o mais completo).
      const last = d.rhr.at(-1)!
      data.restingHr = round1(last.v)
      if (last.source) sources.restingHr = last.source
    }
    if (d.vo2) {
      data.vo2Max = round1(d.vo2.v)
      if (d.vo2.source) sources.vo2Max = d.vo2.source
    }
    if (d.weight) {
      data.weightKg = round1(d.weight.v)
      if (d.weight.source) sources.weightKg = d.weight.source
    }
    if (d.water.length) {
      // Resumo diário: um valor por dia. Sem resumo: um por copo, então soma.
      data.waterMl = Math.round(d.water.reduce((a, p) => a + p.v, 0))
      const s = d.water.find((p) => p.source)?.source
      if (s) sources.waterMl = s
    }
    if (Object.keys(data).length) result.push({ date: key, data, sources })
  }
  return { days: result, ignored: [...ignored], counts }
}

/** Fator para mL a partir da unidade da água no Health Auto Export. */
function waterFactor(units: string) {
  const u = units.replace(/\s+/g, "_")
  if (u === "l" || u === "liter" || u === "litre") return 1000
  if (u === "cl") return 10
  if (u === "dl") return 100
  if (u.includes("oz")) return u.includes("imp") ? 28.4131 : 29.5735
  if (u.includes("cup")) return 236.588
  if (u.includes("gal")) return 3785.41
  return 1
}

/* --------------------------------- Treinos --------------------------------- */

export type ParsedWorkout = Omit<Prisma.HealthWorkoutUncheckedCreateInput, "id" | "userId" | "createdAt" | "updatedAt">

const qtyOf = (v: unknown) => num(v) ?? (v && typeof v === "object" ? num((v as Record<string, unknown>).qty) : null)
const unitsOf = (v: unknown, fallback = "") =>
  (v && typeof v === "object" ? str((v as Record<string, unknown>).units) : null)?.toLowerCase() ?? fallback

const deburr = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()

/**
 * Tipo do treino no padrão do Strava, a partir do nome que o app Saúde dá
 * (em português ou inglês, ex.: "Outdoor Correr", "Treinamento de Força Tradicional").
 */
export function workoutSportType(name: string) {
  const n = deburr(name)
  if (/futebol|futsal|soccer/.test(n)) return "Soccer"
  if (/hiit|intervalad|high intensity/.test(n)) return "HighIntensityIntervalTraining"
  if (/trilha|trail|hiking|caminhada na montanha/.test(n)) return "Hike"
  if (/corr|run/.test(n)) return "Run"
  if (/caminh|walk/.test(n)) return "Walk"
  if (/forca|strength|muscula|weight/.test(n)) return "WeightTraining"
  if (/cicl|bicic|bike|cycl|pedal/.test(n)) return "Ride"
  if (/natac|swim/.test(n)) return "Swim"
  if (/ioga|yoga/.test(n)) return "Yoga"
  if (/pilates/.test(n)) return "Pilates"
  if (/flexib|alonga|stretch/.test(n)) return "Flexibility"
  if (/desaquec|cooldown|cool down/.test(n)) return "Cooldown"
  if (/mente e corpo|mind and body/.test(n)) return "MindAndBody"
  if (/tai ?chi/.test(n)) return "TaiChi"
  if (/eliptic|elliptical/.test(n)) return "Elliptical"
  if (/remo|rowing/.test(n)) return "Rowing"
  return "Workout"
}

/** Converte `data.workouts` em treinos prontos para gravar. Sem id ou datas, fica de fora. */
export function parseWorkouts(list: Record<string, unknown>[]) {
  const out: ParsedWorkout[] = []
  for (const w of list) {
    const externalId = str(w.id)
    const start = parseHaeDate(w.start)
    const end = parseHaeDate(w.end)
    if (!externalId || !start || !end || end.instant <= start.instant) continue
    const name = str(w.name) ?? "Treino"
    const durationSec = Math.round(qtyOf(w.duration) ?? (end.instant.getTime() - start.instant.getTime()) / 1000)

    // Energia: kJ nas versões novas, kcal nas antigas.
    let kcal = qtyOf(w.activeEnergyBurned) ?? qtyOf(w.activeEnergy)
    if (kcal !== null && unitsOf(w.activeEnergyBurned ?? w.activeEnergy, "kcal") === "kj") kcal /= 4.184

    let km = qtyOf(w.distance)
    const distUnits = unitsOf(w.distance, "km")
    if (km !== null) {
      if (distUnits === "mi") km *= 1.609344
      else if (distUnits === "m") km /= 1000
      else if (distUnits === "yd") km *= 0.0009144
    }

    const hr = (w.heartRate ?? {}) as Record<string, unknown>
    const avgHr = qtyOf(w.avgHeartRate) ?? qtyOf(hr.avg)
    const maxHr = qtyOf(w.maxHeartRate) ?? qtyOf(hr.max)
    const minHr = qtyOf(hr.min)

    out.push({
      externalId,
      name,
      sportType: workoutSportType(name),
      start: start.instant,
      end: end.instant,
      durationSec,
      activeKcal: kcal !== null && kcal >= 0 ? Math.round(kcal) : null,
      distanceKm: km !== null && km > 0 ? Math.round(km * 100) / 100 : null,
      avgHr: avgHr ? round1(avgHr) : null,
      maxHr: maxHr ? Math.round(maxHr) : null,
      minHr: minHr ? Math.round(minHr) : null,
      intensityMet: qtyOf(w.intensity) !== null ? round1(qtyOf(w.intensity)!) : null,
      hrRecovery1Min: heartRateRecovery(w.heartRateRecovery, end.instant),
      hrSeries: heartRateSeries(w.heartRateData, start.instant),
      source: str((w.source as Record<string, unknown> | undefined)?.name) ?? str(w.source),
    })
  }
  return out
}

type HrPoint = { t: number; bpm: number }

function hrPoints(list: unknown): HrPoint[] {
  if (!Array.isArray(list)) return []
  const points: HrPoint[] = []
  for (const p of list as Record<string, unknown>[]) {
    const when = parseHaeDate(p?.date)
    const bpm = num(p?.Avg) ?? num(p?.avg) ?? num(p?.qty)
    if (when && bpm !== null && bpm > 20 && bpm < 250) points.push({ t: when.instant.getTime(), bpm })
  }
  return points.sort((a, b) => a.t - b.t)
}

/** FC minuto a minuto: [[segundos desde o início, bpm], ...]. */
function heartRateSeries(list: unknown, start: Date) {
  const points = hrPoints(list)
  if (!points.length) return undefined
  return points.map((p) => [Math.round((p.t - start.getTime()) / 1000), Math.round(p.bpm)])
}

/**
 * Recuperação da FC em 1 minuto: FC no fim do treino menos a FC 60 s depois.
 * Precisa de leituras perto dos dois instantes.
 */
function heartRateRecovery(list: unknown, end: Date) {
  const points = hrPoints(list)
  if (points.length < 2) return null
  const at = (t: number, tolerance: number) => {
    let best: HrPoint | null = null
    for (const p of points) if (!best || Math.abs(p.t - t) < Math.abs(best.t - t)) best = p
    return best && Math.abs(best.t - t) <= tolerance ? best : null
  }
  const first = at(end.getTime(), 20_000)
  const after = first && at(first.t + 60_000, 15_000)
  if (!first || !after || after.t <= first.t) return null
  const drop = first.bpm - after.bpm
  return drop >= 0 && drop < 120 ? Math.round(drop) : null
}

/** Sono resumido (um objeto por noite) ou em trechos (um por estágio). */
function parseSleep(points: Record<string, unknown>[]) {
  const nights = new Map<string, SleepNight>()
  const segments: { key: string; start: WallTime; end: WallTime; hours: number; stage: string; source: string }[] = []

  for (const p of points) {
    if (p.totalSleep !== undefined || p.asleep !== undefined || p.deep !== undefined || p.inBed !== undefined) {
      const start = parseHaeDate(p.sleepStart) ?? parseHaeDate(p.inBedStart)
      const end = parseHaeDate(p.sleepEnd) ?? parseHaeDate(p.inBedEnd)
      const date = parseHaeDate(p.date)
      const key = end ? wakeDayKey(end) : date ? localDay(date) : null
      if (!key) continue
      const deep = num(p.deep)
      const rem = num(p.rem)
      const core = num(p.core)
      const asleep = num(p.asleep)
      const total = num(p.totalSleep) ?? ((asleep ?? 0) + (core ?? 0) + (deep ?? 0) + (rem ?? 0) || null)
      if (!total) continue
      const inBed = num(p.inBed) || null
      const night: SleepNight = {
        sleepMinutes: minutes(total)!,
        deepMinutes: minutes(deep),
        remMinutes: minutes(rem),
        coreMinutes: minutes(core),
        awakeMinutes: minutes(num(p.awake)),
        inBedMinutes: minutes(inBed),
        sleepEfficiency: inBed && inBed >= total * 0.5 ? round1(Math.min(100, (total / inBed) * 100)) : null,
        sleepStart: start?.instant ?? null,
        sleepEnd: end?.instant ?? null,
        source: str(p.source),
      }
      const current = nights.get(key)
      if (!current || night.sleepMinutes > current.sleepMinutes) nights.set(key, night)
    } else {
      const start = parseHaeDate(p.startDate ?? p.start)
      const end = parseHaeDate(p.endDate ?? p.end)
      const stage = str(p.value)?.toLowerCase()
      if (!start || !end || !stage) continue
      const hours = num(p.qty) ?? (end.instant.getTime() - start.instant.getTime()) / 3600_000
      segments.push({ key: wakeDayKey(end), start, end, hours, stage, source: str(p.source) ?? "?" })
    }
  }

  // Trechos: AutoSleep e o Watch podem gravar a mesma noite. Fica uma fonte por
  // noite: a que tem estágios (profundo/REM) ou, se nenhuma tiver, a que somou mais sono.
  const byNight = new Map<string, Map<string, typeof segments>>()
  for (const s of segments) {
    const perSource = byNight.get(s.key) ?? new Map()
    perSource.set(s.source, [...(perSource.get(s.source) ?? []), s])
    byNight.set(s.key, perSource)
  }
  for (const [key, perSource] of byNight) {
    const options = [...perSource].map(([source, segs]) => summarizeSegments(source, segs))
    options.sort((a, b) => Number(b.hasStages) - Number(a.hasStages) || b.night.sleepMinutes - a.night.sleepMinutes)
    const best = options[0]
    if (!best || !best.night.sleepMinutes) continue
    const current = nights.get(key)
    if (!current || best.night.sleepMinutes > current.sleepMinutes) nights.set(key, best.night)
  }
  return nights
}

function summarizeSegments(
  source: string,
  segs: { start: WallTime; end: WallTime; hours: number; stage: string }[]
): { hasStages: boolean; night: SleepNight } {
  const sum = (stages: string[]) => segs.filter((s) => stages.includes(s.stage)).reduce((a, s) => a + s.hours, 0)
  const deep = sum(["deep"])
  const rem = sum(["rem"])
  const core = sum(["core"])
  const plain = sum(["asleep", "unspecified", "asleepunspecified"])
  const awake = sum(["awake"])
  const inBedSegments = sum(["in bed", "inbed"])
  const total = deep + rem + core + plain
  const sleeping = segs.filter((s) => !["awake", "in bed", "inbed"].includes(s.stage))
  const first = (list: typeof segs) => list.reduce<WallTime | null>((m, s) => (!m || s.start.instant < m.instant ? s.start : m), null)
  const last = (list: typeof segs) => list.reduce<WallTime | null>((m, s) => (!m || s.end.instant > m.instant ? s.end : m), null)
  const span = (() => {
    const a = first(segs)
    const b = last(segs)
    return a && b ? (b.instant.getTime() - a.instant.getTime()) / 3600_000 : 0
  })()
  const inBed = inBedSegments || span || null
  const hasStages = deep + rem > 0
  return {
    hasStages,
    night: {
      sleepMinutes: minutes(total)!,
      deepMinutes: hasStages ? minutes(deep) : null,
      remMinutes: hasStages ? minutes(rem) : null,
      coreMinutes: hasStages ? minutes(core) : null,
      awakeMinutes: awake ? minutes(awake) : null,
      inBedMinutes: minutes(inBed),
      sleepEfficiency: inBed && total ? round1(Math.min(100, (total / inBed) * 100)) : null,
      sleepStart: first(sleeping)?.instant ?? null,
      sleepEnd: last(sleeping)?.instant ?? null,
      source: source === "?" ? null : source,
    },
  }
}

/* -------------------------------- Gravação --------------------------------- */

/**
 * Grava os dias (upsert por atleta + dia). Reenviar o mesmo período é seguro.
 * Sem `userId`, grava no usuário logado (upload pela tela Atleta).
 */
export async function importHealthExport(payload: HealthExport, userId?: string) {
  userId ??= await getCurrentAthleteId()
  const parsed = parseHealthExport(payload)
  const workouts = parseWorkouts(payload.data.workouts)

  await prisma.$transaction(async (tx) => {
    for (const d of parsed.days) {
      const date = dateFromKey(d.date)
      const existing = await tx.healthDaily.findUnique({
        where: { userId_date: { userId, date } },
        select: { sources: true, hrvNightCount: true },
      })
      const sources: Record<string, unknown> = { ...((existing?.sources as Record<string, unknown> | null) ?? {}), ...d.sources }
      const data = { ...d.data }
      // Envio que pegou só parte da noite (ex.: começou no meio dela): fica a noite mais completa.
      if (existing?.hrvNightCount && (data.hrvNightCount ?? 0) < existing.hrvNightCount) {
        delete data.hrvNightMs
        delete data.hrvNightCount
      }
      // Dia com água registrada no app: o Saúde não sobrescreve, vale o maior (lib/water.ts).
      if (typeof data.waterMl === "number") {
        const merged = mergeHealthWater(existing?.sources, data.waterMl)
        if (merged) {
          sources.waterLog = merged.waterLog
          data.waterMl = merged.waterMl
        }
      }
      await tx.healthDaily.upsert({
        where: { userId_date: { userId, date } },
        create: { userId, date, ...data, sources: sources as Prisma.InputJsonObject },
        update: { ...data, sources: sources as Prisma.InputJsonObject },
      })
    }
    for (const w of workouts) {
      await tx.healthWorkout.upsert({
        where: { userId_externalId: { userId, externalId: w.externalId } },
        create: { userId, ...w },
        update: w,
      })
    }
  })

  return {
    ok: true as const,
    days: parsed.days.length,
    from: parsed.days[0]?.date ?? null,
    to: parsed.days.at(-1)?.date ?? null,
    metrics: parsed.counts,
    workouts: workouts.length,
    ignored: parsed.ignored,
  }
}

/* --------------------------------- Situação -------------------------------- */

/** Quantos dias do Apple Health já estão no banco e quando foi o último envio. */
export async function getHealthImportStatus() {
  const userId = await getCurrentAthleteId()
  const [agg, nights, waterDays, workouts] = await Promise.all([
    prisma.healthDaily.aggregate({
      where: { userId },
      _count: true,
      _min: { date: true },
      _max: { date: true, updatedAt: true },
    }),
    prisma.healthDaily.count({ where: { userId, sleepMinutes: { not: null } } }),
    prisma.healthDaily.count({ where: { userId, waterMl: { not: null } } }),
    prisma.healthWorkout.aggregate({ where: { userId }, _count: true, _max: { updatedAt: true } }),
  ])
  const lastDay = agg._max.updatedAt
  const lastWorkout = workouts._max.updatedAt
  const lastImportAt = !lastDay ? lastWorkout : !lastWorkout ? lastDay : lastDay > lastWorkout ? lastDay : lastWorkout
  return {
    days: agg._count,
    nights,
    waterDays,
    workouts: workouts._count,
    from: agg._min.date?.toISOString().slice(0, 10) ?? null,
    to: agg._max.date?.toISOString().slice(0, 10) ?? null,
    lastImportAt: lastImportAt?.toISOString() ?? null,
  }
}

export type HealthImportStatus = Awaited<ReturnType<typeof getHealthImportStatus>>
