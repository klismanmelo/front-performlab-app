"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { MapPinIcon, ThermometerSunIcon } from "lucide-react"

import { ActionRow } from "@/components/app/action-row"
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
        <ActionRow
          variant="plain"
          onClick={() => setOpen(true)}
          aria-label={`Clima de hoje: ${heat.label}. Trocar local`}
          className={cn("rounded-lg border md:col-span-2", tone.soft)}
          icon={ThermometerSunIcon}
          iconClassName={tone.text}
          title={
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span className="metric text-lg leading-tight">{Math.round(weather.maxTempC)} °C</span>
              <span className={cn("font-semibold", tone.text)}>{heat.label}</span>
              {heat.extraMl > 0 && (
                <span className="text-xs font-normal text-muted-foreground">+{heat.extraMl} mL na meta</span>
              )}
            </span>
          }
          detail={
            <>
              Máx. hoje · sensação {Math.round(weather.maxApparentC)} °C · umidade {weather.humidityPct}%
              <span className="flex min-w-0 items-center gap-1">
                <MapPinIcon className="size-3 shrink-0" aria-hidden />
                <span className="truncate">{placeLabel({ place: weather.place, source: weather.source })}</span>
              </span>
            </>
          }
          trailing={<span className="font-medium text-primary">Trocar</span>}
        />
      ) : !hasPlace ? (
        <ActionRow
          variant="dashed"
          onClick={() => setOpen(true)}
          className="md:col-span-2"
          icon={ThermometerSunIcon}
          title="Ajustar a meta pelo calor da sua cidade"
          detail="Em dia quente, a meta sobe de 250 a 750 mL"
          trailing={<span className="font-medium text-primary">Escolher</span>}
        />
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
