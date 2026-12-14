import Link from "next/link"
import { DropletIcon, TriangleAlertIcon } from "lucide-react"

import { InfoHint } from "@/components/app/info-hint"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { formatLiters, type WaterToday } from "@/lib/services/water"
import { waterInfo } from "@/lib/metric-info"
import { cn } from "@/lib/utils"

/** Água de hoje contra a meta, com os últimos 7 dias e o aviso de dia de treino/jogo. */
export function WaterCard({ water }: { water: WaterToday }) {
  const { todayMl, goal, baseGoal, last7, avg7, daysOnGoal, loggedDays, alert, trainingDay, gameDay } = water

  if (!water.everLogged) {
    return (
      <Card size="sm" className="mt-3 md:mt-4">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg font-bold">
            <DropletIcon className="size-4 text-muted-foreground" />
            Água
          </CardTitle>
          <CardDescription>
            Meta de hoje {formatLiters(goal)} L. Registre a água no app Saúde (ou WaterMinder) e envie o JSON na aba{" "}
            <Link href="/atleta" className="font-medium text-foreground underline underline-offset-4">
              Atleta
            </Link>{" "}
            para acompanhar aqui.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const pct = Math.min(100, ((todayMl ?? 0) / goal) * 100)
  const reached = (todayMl ?? 0) >= goal
  const max = Math.max(baseGoal, ...last7.map((d) => d.ml ?? 0)) * 1.1

  return (
    <Card className="mt-3 md:mt-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg font-bold">
          <DropletIcon className="size-4 text-sky-400" />
          Água
          <InfoHint info={waterInfo(todayMl, goal, gameDay ? "dia de jogo" : trainingDay ? "dia de treino" : null)} />
        </CardTitle>
        <CardDescription>
          Meta de hoje {formatLiters(goal)} L
          {gameDay ? " (dia de jogo)" : trainingDay ? " (dia de treino)" : ""}
        </CardDescription>
        <Badge variant="outline" className="col-start-2 row-start-1 self-start justify-self-end">
          Apple Health
        </Badge>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
            <p className={cn("font-heading text-4xl font-bold tabular-nums", reached && "text-success")}>
              {todayMl === null ? "—" : formatLiters(todayMl)}
              <span className="ml-1 text-lg font-semibold text-muted-foreground">/ {formatLiters(goal)} L</span>
            </p>
            <p className="pb-1 text-sm text-muted-foreground">
              {todayMl === null ? "Nada registrado hoje" : reached ? "Meta batida" : `${Math.round(pct)}% da meta`}
            </p>
          </div>
          <Progress
            value={pct}
            aria-label="Água de hoje em relação à meta"
            className="[&_[data-slot=progress-indicator]]:bg-sky-400 [&_[data-slot=progress-track]]:h-2"
          />
          {alert && (
            <p className="flex items-start gap-2 rounded-lg border border-amber-400/40 bg-amber-400/10 p-3 text-sm text-amber-200">
              <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-amber-400" />
              {alert}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            {avg7 !== null
              ? `Média de 7 dias: ${formatLiters(avg7)} L · meta batida em ${daysOnGoal} de ${loggedDays} ${loggedDays === 1 ? "dia" : "dias"}`
              : "Sem registros nos últimos 7 dias"}.{" "}
            Atualiza quando você envia o JSON do Saúde.
          </p>
        </div>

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
                title={d.ml === null ? "Sem registro" : `${formatLiters(d.ml)} L`}
                className={cn(
                  "flex-1 rounded-t-sm",
                  d.ml === null ? "h-0.5 bg-muted" : d.ml >= baseGoal ? "bg-sky-400" : "bg-sky-400/45"
                )}
                style={d.ml === null ? undefined : { height: `${Math.max(4, (d.ml / max) * 100)}%` }}
              />
            ))}
          </div>
          <div className="flex gap-1.5 text-center text-[11px] text-muted-foreground">
            {last7.map((d) => (
              <span key={d.key} className="flex-1">
                {d.day}
              </span>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
