import { LeafIcon, WatchIcon } from "lucide-react"

import { GoalProgress } from "@/components/app/goal-progress"
import { InfoHint } from "@/components/app/info-hint"
import { Notice } from "@/components/app/notice"
import { MobilityLogger, MobilityRemoveButton } from "@/components/recuperacao/mobility-logger"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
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
        <CardTitle className="flex items-center gap-2">
          <LeafIcon className="size-4 text-recovery" />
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
          <GoalProgress
            value={Math.round(doneWeek)}
            goal={`${goal} min`}
            pct={(doneWeek / goal) * 100}
            reached={reached}
            status={doneWeek === 0 ? "Nada na semana ainda" : `Faltam ${formatMinutes(missing)}`}
            tone="recovery"
            label="Recuperação ativa da semana em relação à meta"
          >
            {suggestion && (
              <Notice
                size="sm"
                tone={suggestion.tone === "warn" ? "warning" : suggestion.tone === "good" ? "success" : "recovery"}
                icon={suggestion.tone === "warn" ? undefined : LeafIcon}
              >
                {suggestion.text}
              </Notice>
            )}
          </GoalProgress>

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
            <div className={cn("flex items-end gap-1.5", doneWeek > 0 && "h-24")}>
              {days.map((d) => (
                <span
                  key={d.key}
                  title={d.min ? `${d.min} min` : d.key > today ? "" : "Nada"}
                  className={cn("flex-1 rounded-t-sm", d.min ? "bg-recovery" : "h-0.5 bg-muted")}
                  style={d.min ? { height: `${Math.max(4, (d.min / max) * 100)}%` } : undefined}
                />
              ))}
            </div>
            <div className="flex gap-1.5 text-center text-2xs text-muted-foreground">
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
