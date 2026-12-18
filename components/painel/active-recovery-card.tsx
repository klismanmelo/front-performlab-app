import { CheckIcon, LeafIcon, TriangleAlertIcon, WatchIcon } from "lucide-react"

import { InfoHint } from "@/components/app/info-hint"
import { MobilityLogger, MobilityRemoveButton } from "@/components/recuperacao/mobility-logger"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { formatMinutes } from "@/lib/active-recovery"
import { activeRecoveryInfo } from "@/lib/metric-info"
import type { ActiveRecovery } from "@/lib/services/active-recovery"
import { cn } from "@/lib/utils"

/** Recuperação ativa da semana: meta que sobe com o desgaste, sugestão de hoje e registro rápido. */
export function ActiveRecoveryCard({ data, today }: { data: ActiveRecovery; today: string }) {
  const { goal, doneWeek, missing, reached, reason, days, todayItems, suggestion } = data
  const max = Math.max(30, ...days.map((d) => d.min)) * 1.1

  return (
    <Card className="mt-3 md:mt-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg font-bold">
          <LeafIcon className="size-4 text-emerald-400" />
          Recuperação ativa
          <InfoHint info={activeRecoveryInfo(doneWeek, goal, reason)} />
        </CardTitle>
        <CardDescription>
          Meta da semana {formatMinutes(goal)}
          {reason ? ` (${reason})` : ""}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5 md:grid-cols-[1.4fr_1fr] md:gap-6">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2.5">
            <div className="flex items-end justify-between gap-3">
              <p className={cn("font-heading text-4xl font-bold tabular-nums", reached && "text-success")}>
                {Math.round(doneWeek)}
                <span className="ml-1 text-lg font-semibold text-muted-foreground">/ {goal} min</span>
              </p>
              <p className="flex items-center gap-1.5 pb-1 text-sm text-muted-foreground">
                {reached ? (
                  <>
                    <CheckIcon className="size-4 text-success" />
                    <span className="font-medium text-success">Meta batida</span>
                  </>
                ) : doneWeek === 0 ? (
                  "Nada na semana ainda"
                ) : (
                  `Faltam ${formatMinutes(missing)}`
                )}
              </p>
            </div>
            <Progress
              value={Math.min(100, (doneWeek / goal) * 100)}
              aria-label="Recuperação ativa da semana em relação à meta"
              className={cn(
                "[&_[data-slot=progress-track]]:h-2.5",
                reached ? "[&_[data-slot=progress-indicator]]:bg-success" : "[&_[data-slot=progress-indicator]]:bg-emerald-400"
              )}
            />
            {suggestion && (
              <p
                className={cn(
                  "flex items-start gap-2 rounded-lg border p-2.5 text-xs",
                  suggestion.tone === "warn" && "border-amber-400/40 bg-amber-400/10 text-amber-200",
                  suggestion.tone === "info" && "border-emerald-400/30 bg-emerald-400/10 text-emerald-100",
                  suggestion.tone === "good" && "border-success/40 bg-success/10 text-success"
                )}
              >
                {suggestion.tone === "warn" ? (
                  <TriangleAlertIcon className="mt-px size-3.5 shrink-0 text-amber-400" />
                ) : (
                  <LeafIcon className="mt-px size-3.5 shrink-0" />
                )}
                {suggestion.text}
              </p>
            )}
          </div>

          {todayItems.length > 0 && (
            <ul className="flex flex-col gap-1 text-sm" aria-label="Recuperação ativa de hoje">
              {todayItems.map((it, i) => (
                <li key={it.entryId ?? `${it.source}-${i}`} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    {it.source === "watch" && <WatchIcon className="size-3.5 text-muted-foreground" aria-label="Apple Watch" />}
                    {it.label}
                  </span>
                  <span className="flex items-center gap-1 tabular-nums text-muted-foreground">
                    {it.min} min
                    {it.entryId && <MobilityRemoveButton id={it.entryId} label={`${it.label} ${it.min} min`} />}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <MobilityLogger />
        </div>

        <div className="flex flex-col gap-2">
          <div role="img" aria-label="Recuperação ativa por dia nesta semana" className="flex flex-col gap-1.5">
            <div className="flex h-24 items-end gap-1.5">
              {days.map((d) => (
                <span
                  key={d.key}
                  title={d.min ? `${d.min} min` : d.key > today ? "" : "Nada"}
                  className={cn("flex-1 rounded-t-sm", d.min ? "bg-emerald-400" : "h-0.5 bg-muted")}
                  style={d.min ? { height: `${Math.max(4, (d.min / max) * 100)}%` } : undefined}
                />
              ))}
            </div>
            <div className="flex gap-1.5 text-center text-[11px] text-muted-foreground">
              {days.map((d) => (
                <span key={d.key} className={cn("flex-1", d.key === today && "font-semibold text-foreground")}>
                  {d.day}
                </span>
              ))}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Yoga, alongamento, mobilidade e caminhada leve. Fica fora da carga de treino e não entra na nota da Prontidão.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
