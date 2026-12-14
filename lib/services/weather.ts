import "server-only"

import { cacheLife } from "next/cache"
import { z } from "zod"

import { prisma } from "@/lib/db"
import { APP_TIMEZONE } from "@/lib/dates"
import type { DayWeather, SessionWeather, WeatherLocation } from "@/lib/weather"
import { getCurrentAthleteId } from "./athlete"

/*
 * Clima pela Open-Meteo (https://open-meteo.com): grátis para uso não
 * comercial, sem chave e sem cadastro. Se um dia o app virar produto pago, é
 * este arquivo que muda (plano comercial ou outro serviço).
 *
 * - Previsão e últimos ~3 meses: api.open-meteo.com (start_hour/end_hour).
 * - Mais antigo que isso: archive-api.open-meteo.com (reanálise ERA5).
 * - Busca de cidade: geocoding-api.open-meteo.com.
 */

const FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
const ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"
const HOURLY = "temperature_2m,relative_humidity_2m,apparent_temperature"
/** A API de previsão guarda até 92 dias para trás; com folga, o arquivo cobre o resto. */
const FORECAST_PAST_DAYS = 85
/** E prevê até 16 dias à frente. */
const FORECAST_AHEAD_DAYS = 15
const TIMEOUT_MS = 6000
const HOUR = 3600_000
const DAY = 24 * HOUR

export const coordinatesSchema = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
})

export const weatherLocationSchema = coordinatesSchema.extend({
  name: z.string().trim().min(1).max(80).nullable(),
  source: z.enum(["device", "place"]),
})

const hourlySchema = z.object({
  hourly: z.object({
    time: z.array(z.string()),
    temperature_2m: z.array(z.number().nullable()),
    relative_humidity_2m: z.array(z.number().nullable()),
    apparent_temperature: z.array(z.number().nullable()),
  }),
})

/** "2026-12-14T18:00" (UTC), o formato de hora da Open-Meteo. */
const hourKey = (d: Date) => d.toISOString().slice(0, 13) + ":00"
const floorHour = (d: Date) => new Date(Math.floor(d.getTime() / HOUR) * HOUR)
const round1 = (n: number) => Math.round(n * 10) / 10
/** Duas casas (~1 km): basta para o clima e não guarda o endereço exato. */
const roundCoord = (n: number) => Math.round(n * 100) / 100
const avg = (list: number[]) => list.reduce((a, n) => a + n, 0) / list.length

async function getJson(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" })
  if (!response.ok) throw new Error(`Open-Meteo respondeu ${response.status}`)
  return response.json() as Promise<unknown>
}

/**
 * Clima nas horas entre `start` e `end` (inclusive, hora cheia em UTC).
 * Null quando a data está fora do que a Open-Meteo cobre ou a API falhou:
 * o clima nunca impede salvar um treino.
 */
export async function fetchWeather(
  location: WeatherLocation,
  start: Date,
  end: Date,
  now = new Date()
): Promise<SessionWeather | null> {
  const from = floorHour(start < end ? start : end)
  const to = floorHour(end)
  if (to.getTime() - from.getTime() > 12 * HOUR) return null
  if (to.getTime() > now.getTime() + FORECAST_AHEAD_DAYS * DAY) return null

  const params = new URLSearchParams({
    latitude: location.lat.toFixed(4),
    longitude: location.lon.toFixed(4),
    hourly: HOURLY,
    timezone: "GMT",
  })
  let base = FORECAST_URL
  if (now.getTime() - to.getTime() > FORECAST_PAST_DAYS * DAY) {
    base = ARCHIVE_URL
    params.set("start_date", hourKey(from).slice(0, 10))
    params.set("end_date", hourKey(to).slice(0, 10))
  } else {
    params.set("start_hour", hourKey(from))
    params.set("end_hour", hourKey(to))
  }

  try {
    const parsed = hourlySchema.safeParse(await getJson(`${base}?${params}`))
    if (!parsed.success) {
      console.warn("[clima] resposta inesperada da Open-Meteo")
      return null
    }
    return summarize(parsed.data.hourly, from, to, location, now)
  } catch (error) {
    console.warn("[clima] falhou", error instanceof Error ? error.message : error)
    return null
  }
}

/** Junta as horas da sessão: média de temperatura e umidade, maior sensação térmica. */
export function summarize(
  hourly: z.infer<typeof hourlySchema>["hourly"],
  from: Date,
  to: Date,
  location: WeatherLocation,
  now = new Date()
): SessionWeather | null {
  const first = hourKey(from)
  const last = hourKey(to)
  const temps: number[] = []
  const humidity: number[] = []
  const apparent: number[] = []
  hourly.time.forEach((time, i) => {
    if (time < first || time > last) return
    const t = hourly.temperature_2m[i]
    const h = hourly.relative_humidity_2m[i]
    const a = hourly.apparent_temperature[i]
    if (t === null || h === null || a === null) return
    temps.push(t)
    humidity.push(h)
    apparent.push(a)
  })
  if (!temps.length) return null
  return {
    tempC: round1(avg(temps)),
    humidityPct: Math.round(avg(humidity)),
    apparentC: round1(Math.max(...apparent)),
    from: from.toISOString(),
    to: to.toISOString(),
    forecast: to.getTime() > now.getTime(),
    lat: roundCoord(location.lat),
    lon: roundCoord(location.lon),
    place: location.name,
    source: location.source,
  }
}

/* ------------------------------- Clima do dia ------------------------------- */

const dailySchema = z.object({
  daily: z.object({
    time: z.array(z.string()),
    temperature_2m_max: z.array(z.number().nullable()),
    apparent_temperature_max: z.array(z.number().nullable()),
    relative_humidity_2m_mean: z.array(z.number().nullable()),
  }),
})

type DailyRow = { maxTempC: number; maxApparentC: number; humidityPct: number }

/**
 * Máximas de cada dia (no fuso do app) entre `fromKey` e `toKey`, da
 * previsão da Open-Meteo. Fica em cache por algumas horas por local e
 * período: o Painel e o botão de água chamam isto a cada abertura.
 * Lança erro se a API falhar (erro não entra no cache).
 */
async function dailyMaxima(lat: number, lon: number, fromKey: string, toKey: string) {
  "use cache"
  cacheLife("hours")
  const params = new URLSearchParams({
    latitude: lat.toFixed(2),
    longitude: lon.toFixed(2),
    daily: "temperature_2m_max,apparent_temperature_max,relative_humidity_2m_mean",
    timezone: APP_TIMEZONE,
    start_date: fromKey,
    end_date: toKey,
  })
  const parsed = dailySchema.safeParse(await getJson(`${FORECAST_URL}?${params}`))
  if (!parsed.success) throw new Error("resposta inesperada da Open-Meteo (diário)")
  const { time, temperature_2m_max: t, apparent_temperature_max: a, relative_humidity_2m_mean: h } = parsed.data.daily
  const rows: Record<string, DailyRow> = {}
  time.forEach((key, i) => {
    const maxTempC = t[i]
    const maxApparentC = a[i]
    if (maxTempC === null || maxApparentC === null) return
    rows[key] = { maxTempC: round1(maxTempC), maxApparentC: round1(maxApparentC), humidityPct: Math.round(h[i] ?? 0) }
  })
  return rows
}

/**
 * Clima de cada dia no local padrão do atleta, para a meta de água acompanhar
 * o calor da região mesmo sem jogo. Vazio sem local escolhido ou se a API falhar.
 */
export async function dailyWeather(
  location: WeatherLocation | null,
  fromKey: string,
  toKey: string
): Promise<Record<string, DayWeather>> {
  if (!location) return {}
  try {
    const rows = await dailyMaxima(roundCoord(location.lat), roundCoord(location.lon), fromKey, toKey)
    return Object.fromEntries(
      Object.entries(rows).map(([key, r]) => [key, { ...r, place: location.name, source: location.source }])
    )
  } catch (error) {
    console.warn("[clima] diário falhou", error instanceof Error ? error.message : error)
    return {}
  }
}

/* ------------------------------ Busca de cidade ----------------------------- */

const geocodingSchema = z.object({
  results: z
    .array(
      z.object({
        id: z.number(),
        name: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        country_code: z.string().optional(),
        country: z.string().optional(),
        admin1: z.string().optional(),
      })
    )
    .optional(),
})

export type PlaceResult = { id: number; name: string; detail: string; lat: number; lon: number }

/** Sigla dos estados, para mostrar "São Paulo, SP". */
const UF: Record<string, string> = {
  Acre: "AC", Alagoas: "AL", Amapá: "AP", Amazonas: "AM", Bahia: "BA", Ceará: "CE", "Distrito Federal": "DF",
  "Espírito Santo": "ES", Goiás: "GO", Maranhão: "MA", "Mato Grosso": "MT", "Mato Grosso do Sul": "MS",
  "Minas Gerais": "MG", Pará: "PA", Paraíba: "PB", Paraná: "PR", Pernambuco: "PE", Piauí: "PI",
  "Rio de Janeiro": "RJ", "Rio Grande do Norte": "RN", "Rio Grande do Sul": "RS", Rondônia: "RO", Roraima: "RR",
  "Santa Catarina": "SC", "São Paulo": "SP", Sergipe: "SE", Tocantins: "TO",
}

export async function searchPlaces(query: string): Promise<PlaceResult[]> {
  const q = query.trim()
  if (q.length < 2) return []
  const params = new URLSearchParams({ name: q, count: "6", language: "pt", format: "json" })
  const parsed = geocodingSchema.safeParse(await getJson(`${GEOCODING_URL}?${params}`))
  if (!parsed.success) return []
  return (parsed.data.results ?? []).map((r) => {
    const br = r.country_code === "BR"
    const region = r.admin1 ? (br ? (UF[r.admin1] ?? r.admin1) : r.admin1) : null
    return {
      id: r.id,
      name: region ? `${r.name}, ${region}` : r.name,
      detail: [r.admin1, r.country].filter(Boolean).join(" · "),
      lat: r.latitude,
      lon: r.longitude,
    }
  })
}

/* ------------------------------- Local padrão ------------------------------- */

/** Local padrão do atleta para o clima dos jogos (null se ainda não escolheu). */
export async function getWeatherPlace(userId?: string): Promise<WeatherLocation | null> {
  const id = userId ?? (await getCurrentAthleteId())
  const user = await prisma.user.findUnique({
    where: { id },
    select: { weatherPlace: true, weatherLat: true, weatherLon: true },
  })
  if (!user || user.weatherLat === null || user.weatherLon === null) return null
  return {
    lat: user.weatherLat,
    lon: user.weatherLon,
    name: user.weatherPlace,
    source: user.weatherPlace ? "place" : "device",
  }
}

/** Guarda o local escolhido como padrão (null apaga). */
export async function setWeatherPlace(location: z.infer<typeof weatherLocationSchema> | null) {
  const userId = await getCurrentAthleteId()
  await prisma.user.update({
    where: { id: userId },
    data: {
      weatherLat: location ? roundCoord(location.lat) : null,
      weatherLon: location ? roundCoord(location.lon) : null,
      weatherPlace: location?.source === "place" ? location.name : null,
    },
  })
}
