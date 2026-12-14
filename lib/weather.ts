/*
 * Clima do treino: regras que valem no servidor e no navegador.
 *
 * O clima vem da Open-Meteo (grátis, sem chave) e fica guardado na sessão
 * (`TrainingSession.weather`) no formato `SessionWeather`. O nível de calor
 * usa a sensação térmica, que já junta temperatura, umidade e vento, com as
 * faixas do índice de calor do serviço meteorológico dos EUA (NWS):
 * 27 °C atenção, 32 °C atenção extrema e 41 °C perigo.
 */

/** De onde veio o local: atividade do Strava, localização do aparelho ou cidade escolhida. */
export type WeatherSource = "strava" | "device" | "place"

export type WeatherLocation = {
  lat: number
  lon: number
  /** Nome para mostrar ("São Paulo, SP"); null para a localização do aparelho ou do Strava. */
  name: string | null
  source: WeatherSource
}

export type SessionWeather = {
  /** Médias das horas da sessão. */
  tempC: number
  humidityPct: number
  /** Maior sensação térmica nas horas da sessão. */
  apparentC: number
  /** Primeira e última hora usadas (ISO, UTC). */
  from: string
  to: string
  /** True quando a sessão ainda não aconteceu (é previsão). */
  forecast: boolean
  lat: number
  lon: number
  place: string | null
  source: WeatherSource
}

/** Clima de um dia inteiro na região (para a meta de água). */
export type DayWeather = {
  maxTempC: number
  /** Maior sensação térmica do dia. */
  maxApparentC: number
  humidityPct: number
  place: string | null
  source: WeatherSource
}

export type HeatKey = "ok" | "warm" | "hot" | "danger"

export type HeatLevel = {
  key: HeatKey
  label: string
  /** O que fazer com a água, em uma frase. */
  advice: string
  /** Extra na meta de água do dia. */
  extraMl: number
}

const levels: (HeatLevel & { minApparentC: number })[] = [
  {
    key: "danger",
    minApparentC: 41,
    label: "Calor perigoso",
    advice: "Pausas para água e sombra; se der, reduza a intensidade.",
    extraMl: 750,
  },
  {
    key: "hot",
    minApparentC: 32,
    label: "Calor alto",
    advice: "Beba um pouco a cada pausa e reforce a água depois.",
    extraMl: 500,
  },
  {
    key: "warm",
    minApparentC: 27,
    label: "Calor moderado",
    advice: "Leve água e beba nas pausas.",
    extraMl: 250,
  },
  {
    key: "ok",
    minApparentC: -Infinity,
    label: "Clima ameno",
    advice: "Hidratação normal.",
    extraMl: 0,
  },
]

export function heatLevel(apparentC: number): HeatLevel {
  const { key, label, advice, extraMl } = levels.find((l) => apparentC >= l.minApparentC)!
  return { key, label, advice, extraMl }
}

const deg = (n: number) => `${Math.round(n)} °C`

/** "31 °C · 70% umidade" (linha curta para listas). */
export function weatherShort(w: SessionWeather) {
  return `${deg(w.tempC)} · ${Math.round(w.humidityPct)}% umidade`
}

/** "Sensação 34 °C · Umidade 70%". */
export function weatherDetails(w: SessionWeather) {
  return `Sensação ${deg(w.apparentC)} · Umidade ${Math.round(w.humidityPct)}%`
}

export function placeLabel(w: Pick<SessionWeather, "place" | "source">) {
  if (w.place) return w.place
  if (w.source === "strava") return "Local do Strava"
  return "Sua localização"
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null)
const str = (v: unknown) => (typeof v === "string" ? v : null)
const sources: WeatherSource[] = ["strava", "device", "place"]

/** Lê o JSON guardado na sessão. Null quando não tem clima ou o formato não bate. */
export function readWeather(raw: unknown): SessionWeather | null {
  if (!raw || typeof raw !== "object") return null
  const r = raw as Record<string, unknown>
  const tempC = num(r.tempC)
  const humidityPct = num(r.humidityPct)
  const apparentC = num(r.apparentC)
  const lat = num(r.lat)
  const lon = num(r.lon)
  const from = str(r.from)
  const to = str(r.to)
  const source = sources.find((s) => s === r.source)
  if (tempC === null || humidityPct === null || apparentC === null || lat === null || lon === null) return null
  if (!from || !to || !source) return null
  return { tempC, humidityPct, apparentC, from, to, forecast: r.forecast === true, lat, lon, place: str(r.place), source }
}

/**
 * Janela da sessão para o clima: do início ao fim. Sem horário de início,
 * volta a duração a partir do fim (60 min se também não tiver duração).
 */
export function sessionWindow(s: { date: Date; startedAt: Date | null; durationMin: number | null }) {
  const end = s.date
  const start = s.startedAt && s.startedAt < end ? s.startedAt : new Date(end.getTime() - (s.durationMin ?? 60) * 60_000)
  return { start, end }
}
