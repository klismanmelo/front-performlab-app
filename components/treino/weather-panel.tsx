"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { LocateFixedIcon, MapPinIcon, SearchIcon, ThermometerSunIcon } from "lucide-react"

import { heatTone } from "@/components/app/weather-badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"
import { api } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { heatLevel, placeLabel, weatherDetails, type SessionWeather, type WeatherLocation } from "@/lib/weather"

type Place = { id: number; name: string; detail: string; lat: number; lon: number }

/** Hora cheia: a Open-Meteo é de hora em hora, então minutos não mudam o resultado. */
const hourOf = (iso: string) => iso.slice(0, 13)

/**
 * Clima do jogo na tela de registro. Usa o local padrão do atleta; sem ele,
 * oferece a localização do aparelho ou a busca de cidade. O local escolhido
 * vira o padrão dos próximos jogos e vai junto ao salvar (o servidor busca o
 * clima de novo e guarda na sessão). Se a atividade estiver no Strava, o
 * ponto de início dela substitui este local depois.
 */
export function WeatherPanel({
  place,
  start,
  end,
  during,
  onLocationChange,
}: {
  place: WeatherLocation | null
  start: string
  end: string
  /** True quando a janela é a do jogo gravado no Watch (senão é "agora"). */
  during: boolean
  onLocationChange: (location: WeatherLocation | null) => void
}) {
  const [location, setLocation] = useState(place)
  const [picking, setPicking] = useState(!place)
  const [result, setResult] = useState<{ key: string; weather: SessionWeather | null; failed: boolean } | null>(null)

  const key = location ? `${location.lat},${location.lon}|${hourOf(start)}|${hourOf(end)}` : null
  const loading = key !== null && result?.key !== key
  const current = !loading && result ? result : null

  useEffect(() => {
    if (!location || !key) return
    let alive = true
    const params = new URLSearchParams({
      lat: String(location.lat),
      lon: String(location.lon),
      source: location.source === "strava" ? "place" : location.source,
      start,
      end,
    })
    if (location.name) params.set("name", location.name)
    api<{ weather: SessionWeather | null }>(`/weather?${params}`)
      .then(({ weather }) => alive && setResult({ key, weather, failed: false }))
      .catch(() => alive && setResult({ key, weather: null, failed: true }))
    return () => {
      alive = false
    }
    // `key` já resume local e horário; start/end mudando dentro da mesma hora não busca de novo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  function choose(next: WeatherLocation) {
    setLocation(next)
    setPicking(false)
    onLocationChange(next)
    // Vira o padrão dos próximos jogos. Se falhar, só não fica salvo como padrão.
    api("/weather/place", { method: "PUT", body: next }).catch(() => undefined)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-medium">
          <ThermometerSunIcon className="size-4 text-muted-foreground" aria-hidden />
          Clima {during ? "durante o jogo" : "agora"}
        </p>
        {location && !picking && (
          <button
            type="button"
            onClick={() => setPicking(true)}
            className="flex min-w-0 items-center gap-1 rounded-md px-1.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground"
          >
            <MapPinIcon className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">{placeLabel({ place: location.name, source: location.source })}</span>
            <span className="font-medium text-primary">· Trocar</span>
          </button>
        )}
      </div>

      {picking ? (
        <PlacePicker
          hasPlace={Boolean(location)}
          onChoose={choose}
          onCancel={location ? () => setPicking(false) : undefined}
        />
      ) : loading ? (
        <Skeleton className="h-[92px]" />
      ) : current?.weather ? (
        <WeatherSummary weather={current.weather} />
      ) : (
        <p className="rounded-lg border border-dashed px-3 py-3 text-xs text-muted-foreground">
          {current?.failed
            ? "Não deu para buscar o clima agora. O jogo salva normalmente e o clima é buscado de novo ao salvar."
            : "Sem dados de clima para esse horário."}
        </p>
      )}
    </div>
  )
}

function WeatherSummary({ weather }: { weather: SessionWeather }) {
  const heat = heatLevel(weather.apparentC)
  const tone = heatTone[heat.key]
  return (
    <div className={cn("flex flex-col gap-2 rounded-lg border px-3 py-3", tone.soft)}>
      <div className="flex items-end gap-3">
        <p className="font-heading text-4xl leading-none font-bold tabular-nums">
          {Math.round(weather.tempC)}
          <span className="text-2xl text-muted-foreground">°C</span>
        </p>
        <div className="min-w-0 pb-0.5">
          <p className={cn("text-sm font-semibold", tone.text)}>
            {heat.label}
            {weather.forecast ? <span className="font-normal text-muted-foreground"> · previsão</span> : null}
          </p>
          <p className="text-xs text-muted-foreground">{weatherDetails(weather)}</p>
        </div>
      </div>
      <p className="text-xs">
        {heat.advice}
        {heat.extraMl ? <span className="text-muted-foreground"> Meta de água de hoje +{heat.extraMl} mL.</span> : null}
      </p>
      <p className="text-[11px] text-muted-foreground">
        Dados:{" "}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
          Open-Meteo
        </a>
      </p>
    </div>
  )
}

export function PlacePicker({
  hasPlace,
  onChoose,
  onCancel,
}: {
  hasPlace: boolean
  onChoose: (location: WeatherLocation) => void
  onCancel?: () => void
}) {
  const [query, setQuery] = useState("")
  const [places, setPlaces] = useState<{ q: string; list: Place[] } | null>(null)
  const [locating, setLocating] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const q = query.trim()
  const searching = q.length >= 2 && places?.q !== q
  const list = useMemo(() => (q.length >= 2 && places?.q === q ? places.list : []), [places, q])

  useEffect(() => {
    if (q.length < 2) return
    let alive = true
    const timer = setTimeout(() => {
      api<{ places: Place[] }>(`/weather/places?q=${encodeURIComponent(q)}`)
        .then(({ places }) => alive && setPlaces({ q, list: places }))
        .catch(() => alive && setPlaces({ q, list: [] }))
    }, 300)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [q])

  function locateDevice() {
    if (!("geolocation" in navigator)) {
      toast.add({ title: "Localização indisponível", description: "Busque a cidade pelo nome.", type: "error" })
      inputRef.current?.focus()
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        onChoose({ lat: pos.coords.latitude, lon: pos.coords.longitude, name: null, source: "device" })
      },
      () => {
        setLocating(false)
        toast.add({
          title: "Sem acesso à localização",
          description: "Permita a localização no navegador ou busque a cidade pelo nome.",
          type: "error",
        })
        inputRef.current?.focus()
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 10 * 60_000 }
    )
  }

  return (
    <div className="flex flex-col gap-2">
      {!hasPlace && (
        <p className="text-xs text-muted-foreground">
          Onde você joga? O calor do jogo ajusta a meta de água do dia. Fica salvo para os próximos jogos.
        </p>
      )}
      <Button type="button" variant="outline" className="h-11 justify-start" onClick={locateDevice} disabled={locating}>
        {locating ? <Spinner /> : <LocateFixedIcon />}
        {locating ? "Buscando sua localização…" : "Usar minha localização"}
      </Button>
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar cidade"
          aria-label="Buscar cidade"
          autoComplete="off"
          className="h-11 pl-9"
        />
        {searching && <Spinner className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground" />}
      </div>
      {list.length > 0 && (
        <ul className="flex flex-col overflow-hidden rounded-lg border" aria-label="Cidades encontradas">
          {list.map((p) => (
            <li key={p.id} className="border-b last:border-b-0">
              <button
                type="button"
                onClick={() => onChoose({ lat: p.lat, lon: p.lon, name: p.name, source: "place" })}
                className="flex w-full flex-col px-3 py-2 text-left transition-colors hover:bg-muted/40"
              >
                <span className="text-sm font-medium">{p.name}</span>
                <span className="text-xs text-muted-foreground">{p.detail}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {q.length >= 2 && !searching && list.length === 0 && (
        <p className="text-xs text-muted-foreground">Nenhuma cidade com esse nome.</p>
      )}
      {onCancel && (
        <Button type="button" variant="ghost" size="sm" className="self-start" onClick={onCancel}>
          Cancelar
        </Button>
      )}
    </div>
  )
}
