import { CheckIcon, ChevronDownIcon, XIcon } from "lucide-react"

import { WaterGoalIcon } from "@/components/agua/water-goal-icon"
import { InfoHint } from "@/components/app/info-hint"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { Dashboard } from "@/lib/services/dashboard"
import { cn } from "@/lib/utils"

type Day = Dashboard["weekPlan"][number]

const dayStatus = (d: Day) => (d.done ? "feito" : d.missed ? "não feito" : d.rest ? "descanso" : "planejado")

/** A semana em uma linha, o treino de hoje logo abaixo e a lista completa ao abrir. */
export function WeekCard({
  days,
  sessions,
  waterDays,
  className,
}: {
  days: Day[]
  sessions: Dashboard["weekSessions"]
  waterDays: number
  className?: string
}) {
  const today = days.find((d) => d.today)
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-1 text-lg font-bold">
          Sua semana
          <InfoHint info={sessions.info} />
        </CardTitle>
        <CardAction className="metric text-2xl">
          {sessions.done}
          <span className="text-base font-medium text-muted-foreground"> / {sessions.planned}</span>
          <span className="sr-only"> sessões feitas</span>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ol className="grid grid-cols-7 gap-1">
          {days.map((d) => (
            <li key={d.key} aria-current={d.today ? "date" : undefined} className="flex flex-col items-center gap-1.5">
              <span className={cn("text-xs text-muted-foreground", d.today && "font-semibold text-foreground")}>{d.day}</span>
              <span
                aria-hidden
                className={cn(
                  "grid size-9 place-items-center rounded-full border border-transparent text-muted-foreground",
                  d.done && "bg-primary text-primary-foreground",
                  d.missed && "bg-destructive/15 text-destructive",
                  !d.done && !d.missed && !d.rest && "border-dashed border-foreground/40",
                  d.today && "ring-2 ring-primary ring-offset-2 ring-offset-card"
                )}
              >
                {d.done ? (
                  <CheckIcon className="size-4" strokeWidth={3} />
                ) : d.missed ? (
                  <XIcon className="size-4" />
                ) : d.rest ? (
                  <span className="h-0.5 w-2 rounded-full bg-muted-foreground/50" />
                ) : null}
              </span>
              <span className="sr-only">
                {dayStatus(d)}: {d.title}
              </span>
            </li>
          ))}
        </ol>

        {today && (
          <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/60 px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Hoje</p>
              <p className="line-clamp-2 text-sm font-semibold">{today.title}</p>
            </div>
            {today.done && (
              <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-success">
                <CheckIcon className="size-4" /> Feito
              </span>
            )}
          </div>
        )}

        <details className="group/week">
          <summary className="-my-2 flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 rounded-md text-sm text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
            Ver os 7 dias
            <ChevronDownIcon className="size-4 transition-transform group-open/week:rotate-180 motion-reduce:transition-none" />
          </summary>
          <ul className="mt-3 flex flex-col divide-y">
            {days.map((d) => (
              <li key={d.key} className="flex items-center gap-3 py-2.5 text-sm">
                <span className={cn("w-8 shrink-0 text-muted-foreground", d.today && "font-semibold text-primary")}>{d.day}</span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className={cn("line-clamp-2", !d.done && !d.today && "text-muted-foreground")}>{d.title}</span>
                  {d.replaced && (
                    <span className="truncate text-xs text-muted-foreground">
                      no lugar de <span className="line-through decoration-muted-foreground/60">{d.replaced}</span>
                    </span>
                  )}
                </span>
                {d.waterReached && <WaterGoalIcon className="size-4" />}
                {d.done && <CheckIcon className="size-4 text-primary" aria-label="Feito" />}
                {d.missed && <XIcon className="size-4 text-destructive" aria-label="Não feito" />}
              </li>
            ))}
          </ul>
          {waterDays > 0 && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
              <WaterGoalIcon decorative className="size-3.5" />
              Meta de água batida em {waterDays} {waterDays === 1 ? "dia" : "dias"}
            </p>
          )}
        </details>
      </CardContent>
    </Card>
  )
}
