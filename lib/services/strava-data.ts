import "server-only"

import type { Prisma } from "@/generated/prisma/client"
import { prisma } from "@/lib/db"
import { getCurrentAthleteId } from "./athlete"
import { getStravaStatus, stravaFetch } from "./strava"

/*
 * Números das atividades do Strava para o Painel e a Evolução.
 *
 * Política da API (seção 6.2): dados do Strava ficam no máximo 7 dias. Tudo
 * passa pela tabela strava_cache, que apaga o que tiver mais de 7 dias antes
 * de cada leitura. Nada daqui entra nos dados permanentes nem na exportação.
 */

const MAX_AGE_MS = 7 * 24 * 3600_000
/** Lista de atividades: curta, para atividades novas aparecerem logo. */
const LIST_FRESH_MS = 15 * 60_000
/** Números de uma atividade: renova 1×/dia (o atleta pode editar no Strava). */
const ACTIVITY_FRESH_MS = 24 * 3600_000

/**
 * Sprint: velocidade ≥ 20 km/h por pelo menos 2 s. Um novo sprint só conta
 * depois de 3 s abaixo do limite (evita contar o mesmo esforço duas vezes
 * por ruído do GPS).
 */
export const SPRINT_KMH = 20
const SPRINT_MIN_SEC = 2
const SPRINT_GAP_SEC = 3

/** Tipos do Strava tratados como futebol (jogo ou treino de campo). */
export const FOOTBALL_TYPES = ["Soccer"]
/** Tipos em que vale buscar velocidade para contar sprints. */
const SPRINT_TYPES = ["Soccer", "Run", "TrailRun", "HighIntensityIntervalTraining"]

export type ActivityStats = {
  id: string
  name: string
  sportType: string
  start: string
  movingMin: number
  elapsedMin: number
  distanceKm: number | null
  avgHr: number | null
  maxHr: number | null
  /** "Esforço relativo" do Strava (suffer_score); exige FC. */
  relativeEffort: number | null
  avgSpeedKmh: number | null
  maxSpeedKmh: number | null
  sprints: number | null
  calories: number | null
}

type ActivitySummary = {
  id: number
  id_str?: string
  name: string
  sport_type: string
  start_date: string
  elapsed_time: number
  moving_time: number
  distance: number
  average_heartrate?: number
  max_heartrate?: number
  suffer_score?: number | null
  average_speed?: number
  max_speed?: number
}

type ActivityDetail = ActivitySummary & { calories?: number }

type Streams = { velocity_smooth?: { data: number[] }; time?: { data: number[] } }

const idOf = (a: { id: number; id_str?: string }) => a.id_str ?? String(a.id)
const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d

/* ---------------------------------- Cache ---------------------------------- */

async function purgeExpired() {
  await prisma.stravaCache.deleteMany({ where: { fetchedAt: { lt: new Date(Date.now() - MAX_AGE_MS) } } })
}

/** Buscas em andamento por chave: duas partes da tela pedindo a mesma atividade fazem uma chamada só. */
const inFlight = new Map<string, Promise<unknown>>()

function cached<T>(userId: string, key: string, freshMs: number, load: () => Promise<T>): Promise<T> {
  // A chave leva o usuário: cada conta tem o próprio cache, inclusive a lista
  // de atividades de um período ("list:<de>:<até>"), que seria igual para todos.
  const userKey = `${userId}:${key}`
  const running = inFlight.get(userKey)
  if (running) return running as Promise<T>
  const promise = readThrough(userId, userKey, freshMs, load).finally(() => inFlight.delete(userKey))
  inFlight.set(userKey, promise)
  return promise
}

async function readThrough<T>(userId: string, key: string, freshMs: number, load: () => Promise<T>): Promise<T> {
  const row = await prisma.stravaCache.findUnique({ where: { key } })
  if (row && row.userId === userId && Date.now() - row.fetchedAt.getTime() < freshMs) return row.data as T
  let data: T
  try {
    data = await load()
  } catch (error) {
    // Sem rede ou limite do Strava: usa o que tiver (sempre com menos de 7 dias).
    if (row && row.userId === userId) return row.data as T
    throw error
  }
  const json = data as Prisma.InputJsonValue
  await prisma.stravaCache
    .upsert({
      where: { key },
      create: { key, userId, data: json },
      update: { userId, data: json, fetchedAt: new Date() },
    })
    .catch((error) => console.warn("[strava] não deu para gravar o cache", key, error))
  return data
}

/** Roda `fn` em no máximo `limit` itens ao mesmo tempo (limites do Strava). */
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>) {
  const out: R[] = new Array(items.length)
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++
        out[i] = await fn(items[i])
      }
    })
  )
  return out
}

/* ------------------------------ Sprints e números -------------------------- */

export function countSprints(speed: number[], time: number[]) {
  const limit = SPRINT_KMH / 3.6
  let sprints = 0
  let runStart: number | null = null
  let lastSprintEnd = -Infinity
  let counted = false
  for (let i = 0; i < speed.length; i++) {
    const t = time[i] ?? i
    if (speed[i] >= limit) {
      if (runStart === null) {
        runStart = t
        counted = false
      }
      if (!counted && t - runStart >= SPRINT_MIN_SEC) {
        if (runStart - lastSprintEnd >= SPRINT_GAP_SEC) sprints++
        counted = true
      }
    } else if (runStart !== null) {
      if (counted) lastSprintEnd = t
      runStart = null
    }
  }
  return sprints
}

async function loadActivityStats(id: string): Promise<ActivityStats> {
  const a = await stravaFetch<ActivityDetail>(`/activities/${id}`)
  let sprints: number | null = null
  if (SPRINT_TYPES.includes(a.sport_type) && a.distance > 0) {
    try {
      const s = await stravaFetch<Streams>(`/activities/${id}/streams?keys=velocity_smooth,time&key_by_type=true`)
      if (s.velocity_smooth?.data.length) sprints = countSprints(s.velocity_smooth.data, s.time?.data ?? [])
    } catch {
      sprints = null
    }
  }
  return {
    id: idOf(a),
    name: a.name,
    sportType: a.sport_type,
    start: a.start_date,
    movingMin: Math.round(a.moving_time / 60),
    elapsedMin: Math.round(a.elapsed_time / 60),
    distanceKm: a.distance > 0 ? round(a.distance / 1000, 2) : null,
    avgHr: a.average_heartrate ? Math.round(a.average_heartrate) : null,
    maxHr: a.max_heartrate ? Math.round(a.max_heartrate) : null,
    relativeEffort: a.suffer_score ?? null,
    avgSpeedKmh: a.average_speed ? round(a.average_speed * 3.6) : null,
    maxSpeedKmh: a.max_speed ? round(a.max_speed * 3.6) : null,
    sprints,
    calories: a.calories ? Math.round(a.calories) : null,
  }
}

/* --------------------------------- Consultas -------------------------------- */

/**
 * Números de cada atividade pedida (pelo cache). Atividades apagadas no
 * Strava ou que falharem ficam de fora do resultado.
 */
export async function getActivityStats(ids: string[]) {
  const userId = await getCurrentAthleteId()
  await purgeExpired()
  const unique = [...new Set(ids)]
  const results = await mapLimit(unique, 4, (id) =>
    cached(userId, `activity:${id}`, ACTIVITY_FRESH_MS, () => loadActivityStats(id)).catch(() => null)
  )
  return new Map(results.filter((r): r is ActivityStats => r !== null).map((r) => [r.id, r]))
}

/** Atividades do Strava no intervalo, com os números de cada uma. */
export async function getActivitiesBetween(after: Date, before: Date, filter?: (sportType: string) => boolean) {
  const userId = await getCurrentAthleteId()
  await purgeExpired()
  // Arredonda para a hora, para o cache da lista ser reaproveitado.
  const hour = 3600_000
  const from = Math.floor(after.getTime() / hour) * hour
  const to = Math.ceil(before.getTime() / hour) * hour
  const list = await cached(userId, `list:${from}:${to}`, LIST_FRESH_MS, async () => {
    const all: { id: string; sportType: string }[] = []
    for (let page = 1; page <= 5; page++) {
      const params = new URLSearchParams({
        after: String(from / 1000),
        before: String(to / 1000),
        per_page: "100",
        page: String(page),
      })
      const items = await stravaFetch<ActivitySummary[]>(`/athlete/activities?${params}`)
      all.push(...items.map((a) => ({ id: idOf(a), sportType: a.sport_type })))
      if (items.length < 100) break
    }
    return all
  })
  const wanted = filter ? list.filter((a) => filter(a.sportType)) : list
  const stats = await getActivityStats(wanted.map((a) => a.id))
  return wanted
    .map((a) => stats.get(a.id))
    .filter((a): a is ActivityStats => Boolean(a))
    .sort((a, b) => a.start.localeCompare(b.start))
}

/**
 * Executa `load` só se o Strava estiver conectado, e nunca deixa uma falha do
 * Strava derrubar a tela: devolve o motivo para a tela mostrar.
 */
export async function withStrava<T>(
  load: () => Promise<T>
): Promise<{ status: "ok"; data: T } | { status: "disconnected" } | { status: "error"; message: string }> {
  const { connected } = await getStravaStatus()
  if (!connected) return { status: "disconnected" }
  try {
    return { status: "ok", data: await load() }
  } catch (error) {
    console.warn("[strava] leitura falhou", error)
    return { status: "error", message: error instanceof Error ? error.message : "Erro no Strava" }
  }
}
