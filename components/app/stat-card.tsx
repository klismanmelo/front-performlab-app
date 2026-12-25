import { ArrowDownIcon, ArrowUpIcon } from "lucide-react"

import { Card, CardContent } from "@/components/ui/card"
import type { StatCardData } from "@/lib/types"
import { cn } from "@/lib/utils"
import { InfoHint } from "./info-hint"

export function StatCard({
  label,
  value,
  unit,
  hint,
  trend,
  info,
  className,
}: StatCardData & { className?: string }) {
  const TrendIcon = trend === "down" ? ArrowDownIcon : ArrowUpIcon
  return (
    <Card size="sm" className={className}>
      <CardContent>
        <dl className="flex flex-col gap-1">
          <dt>
            <CardLabel info={info}>{label}</CardLabel>
          </dt>
          <dd className="metric text-2xl md:text-3xl">
            {value}
            {unit && <span className="ml-1 text-lg font-semibold md:text-2xl">{unit}</span>}
          </dd>
          {hint && (
            <dd className={cn("flex items-center gap-1 text-xs", trend ? "text-success" : "text-muted-foreground")}>
              {trend && trend !== "flat" && <TrendIcon className="size-3" strokeWidth={3} aria-hidden />}
              {hint}
            </dd>
          )}
        </dl>
      </CardContent>
    </Card>
  )
}

/** Título pequeno de um card de número, com o "ⓘ" quando há explicação. */
export function CardLabel({ children, info }: { children: React.ReactNode; info?: StatCardData["info"] }) {
  return (
    <div className="flex items-start justify-between gap-1">
      <p className="text-xs text-muted-foreground md:text-sm">{children}</p>
      {info && <InfoHint info={info} className="-mr-1.5" />}
    </div>
  )
}
