"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { MapPinIcon, ThermometerSunIcon } from "lucide-react"

import { heatTone } from "@/components/app/weather-badge"
import { PlacePicker } from "@/components/treino/weather-panel"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { toast } from "@/components/ui/toast"
import { api, errorMessage } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { heatLevel, placeLabel, type DayWeather, type WeatherLocation } from "@/lib/weather"

/**
 * Clima de hoje na região, dentro do card de Água: a sensação térmica máxima
 * do dia ajusta a meta. Sem local escolhido, convida a escolher a cidade.
 */
export function WaterWeather({ weather, hasPlace }: { weather: DayWeather | null; hasPlace: boolean }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)

  async function choose(location: WeatherLocation) {
    try {
      await api("/weather/place", { method: "PUT", body: location })
      setOpen(false)
      router.refresh()
    } catch (error) {
      toast.add({ title: "Não deu para salvar o local", description: errorMessage(error), type: "error" })
    }
  }

  const heat = weather ? heatLevel(weather.maxApparentC) : null
  const tone = heat ? heatTone[heat.key] : null

  return (
    <>
      {weather && heat && tone ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={cn(
            "flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors hover:brightness-110 md:col-span-2",
            tone.soft
          )}
          aria-label={`Clima de hoje: ${heat.label}. Trocar local`}
        >
          <ThermometerSunIcon className={cn("size-5 shrink-0", tone.text)} aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-heading text-lg leading-tight font-bold tabular-nums">
                {Math.round(weather.maxTempC)} °C
              </span>
              <span className={cn("text-sm font-semibold", tone.text)}>{heat.label}</span>
              {heat.extraMl > 0 && <span className="text-xs text-muted-foreground">+{heat.extraMl} mL na meta</span>}
            </span>
            <span className="block text-xs text-muted-foreground">
              Máx. hoje · sensação {Math.round(weather.maxApparentC)} °C · umidade {weather.humidityPct}%
            </span>
            <span className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
              <MapPinIcon className="size-3 shrink-0" aria-hidden />
              <span className="truncate">{placeLabel({ place: weather.place, source: weather.source })}</span>
              <span className="shrink-0 font-medium text-primary">· Trocar</span>
            </span>
          </span>
        </button>
      ) : !hasPlace ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-full items-center gap-3 rounded-lg border border-dashed px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted/40 md:col-span-2"
        >
          <ThermometerSunIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-medium">Ajustar a meta pelo calor da sua cidade</span>
            <span className="block text-xs text-muted-foreground">Em dia quente, a meta sobe de 250 a 750 mL</span>
          </span>
          <span className="text-sm font-medium text-primary">Escolher</span>
        </button>
      ) : null}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Local do clima</DialogTitle>
            <DialogDescription>
              A previsão de hoje nesse local ajusta a meta de água. Também vale para o clima dos jogos.
            </DialogDescription>
          </DialogHeader>
          <PlacePicker hasPlace onChoose={choose} />
        </DialogContent>
      </Dialog>
    </>
  )
}
