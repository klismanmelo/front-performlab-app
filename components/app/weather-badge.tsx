import { ThermometerSunIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { heatLevel, weatherShort, type HeatKey, type SessionWeather } from "@/lib/weather"

/** Cor de cada nível de calor (texto e fundo suave). */
export const heatTone: Record<HeatKey, { text: string; soft: string }> = {
  ok: { text: "text-sky-400", soft: "bg-sky-400/10 border-sky-400/30" },
  warm: { text: "text-amber-400", soft: "bg-amber-400/10 border-amber-400/30" },
  hot: { text: "text-orange-500", soft: "bg-orange-500/10 border-orange-500/30" },
  danger: { text: "text-destructive", soft: "bg-destructive/10 border-destructive/30" },
}

/** Linha curta do clima de uma sessão: "31 °C · 70% umidade", na cor do calor. */
export function WeatherInline({ weather, className }: { weather: SessionWeather; className?: string }) {
  const heat = heatLevel(weather.apparentC)
  return (
    <span
      className={cn("inline-flex items-center gap-1", heatTone[heat.key].text, className)}
      title={`${heat.label} · sensação ${Math.round(weather.apparentC)} °C`}
    >
      <ThermometerSunIcon className="size-3.5 shrink-0" aria-hidden />
      {weatherShort(weather)}
    </span>
  )
}
