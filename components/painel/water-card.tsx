import { DropletIcon } from "lucide-react"

import { WaterGoalIcon } from "@/components/agua/water-goal-icon"
import { WaterToday } from "@/components/agua/water-today"
import { InfoHint } from "@/components/app/info-hint"
import { WaterShareButton } from "@/components/compartilhar/share-buttons"
import { WaterWeather } from "@/components/painel/water-weather"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { formatLiters, toClientWater, type WaterToday as WaterTodayData } from "@/lib/services/water"
import { waterInfo } from "@/lib/metric-info"
import { goalReason } from "@/lib/water"
import { cn } from "@/lib/utils"

/** Água de hoje: registro rápido, progresso contra a meta e os últimos 7 dias. */
export function WaterCard({ water }: { water: WaterTodayData }) {
  const { todayMl, goal, baseGoal, last7, avg7, daysOnGoal, loggedDays, healthMl } = water
  const reason = goalReason(water)
  const max = Math.max(goal, ...last7.map((d) => d.ml ?? 0)) * 1.1

  return (
    <Card className="mt-3 md:mt-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg font-bold">
          <DropletIcon className="size-4 text-sky-400" />
          Água
          <InfoHint info={waterInfo(todayMl, goal, reason)} />
        </CardTitle>
        <CardDescription>
          Meta de hoje {formatLiters(goal)} L
          {reason ? ` (${reason})` : ""}
        </CardDescription>
        <div className="col-start-2 row-span-2 row-start-1 flex flex-col items-end gap-2 self-start justify-self-end">
          {healthMl !== null && <Badge variant="outline">+ app Saúde</Badge>}
          <WaterShareButton initial={toClientWater(water)} apparentC={water.weatherToday?.maxApparentC ?? null} />
        </div>
      </CardHeader>
      <CardContent className="grid gap-5 md:grid-cols-[1.4fr_1fr] md:gap-6">
        <WaterWeather weather={water.weatherToday} hasPlace={water.hasPlace} />
        <WaterToday initial={toClientWater(water)} />

        <div className="flex flex-col gap-2">
          <div role="img" aria-label="Água nos últimos 7 dias" className="flex flex-col gap-1.5">
            <div className="relative flex h-24 items-end gap-1.5">
              <span
                className="absolute inset-x-0 border-t border-dashed border-muted-foreground/50"
                style={{ bottom: `${(baseGoal / max) * 100}%` }}
                aria-hidden
              />
              {last7.map((d) => (
                <span
                  key={d.key}
                  title={d.ml === null ? "Sem registro" : `${formatLiters(d.ml)} L${d.reached ? " · meta batida" : ""}`}
                  className={cn(
                    "flex-1 rounded-t-sm",
                    d.ml === null ? "h-0.5 bg-muted" : d.reached ? "bg-sky-400" : "bg-sky-400/45"
                  )}
                  style={d.ml === null ? undefined : { height: `${Math.max(4, (d.ml / max) * 100)}%` }}
                />
              ))}
            </div>
            <div className="flex gap-1.5 text-center text-[11px] text-muted-foreground">
              {last7.map((d) => (
                <span key={d.key} className="flex flex-1 flex-col items-center gap-0.5">
                  {d.day}
                  {d.reached ? <WaterGoalIcon decorative className="size-3" /> : <span className="size-3" />}
                </span>
              ))}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {avg7 !== null
              ? `Média de 7 dias: ${formatLiters(avg7)} L · meta batida em ${daysOnGoal} de ${loggedDays} ${loggedDays === 1 ? "dia" : "dias"}.`
              : "Sem registros nos últimos 7 dias."}
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
