import { ArrowDownIcon, ArrowUpIcon } from "lucide-react"

import { Card, CardContent } from "@/components/ui/card"
import type { StatCard as StatCardData } from "@/lib/mock-data"
import { cn } from "@/lib/utils"

export function StatCard({
  label,
  value,
  unit,
  hint,
  trend,
  className,
}: StatCardData & { className?: string }) {
  const TrendIcon = trend === "down" ? ArrowDownIcon : ArrowUpIcon
  return (
    <Card size="sm" className={cn("gap-1", className)}>
      <CardContent className="flex flex-col gap-1">
        <p className="text-xs text-muted-foreground md:text-sm">{label}</p>
        <p className="font-heading text-2xl font-bold tabular-nums md:text-3xl">
          {value}
          {unit && <span className="ml-1 text-lg font-semibold md:text-2xl">{unit}</span>}
        </p>
        <p
          className={cn(
            "flex items-center gap-1 text-xs",
            trend ? "text-success" : "text-muted-foreground"
          )}
        >
          {trend && trend !== "flat" && <TrendIcon className="size-3" strokeWidth={3} />}
          {hint}
        </p>
      </CardContent>
    </Card>
  )
}
