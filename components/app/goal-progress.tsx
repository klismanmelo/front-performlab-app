import { CircleCheckIcon } from "lucide-react"

import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"

/** Quanto foi feito de uma meta: número grande, o que falta e a barra na cor do assunto. */
export function GoalProgress({
  value,
  goal,
  pct,
  reached,
  status,
  tone,
  label,
  icon,
  children,
  className,
}: {
  value: React.ReactNode
  /** Meta já com a unidade, por exemplo "2,5 L". */
  goal: React.ReactNode
  pct: number
  reached: boolean
  /** O que falta, enquanto a meta não foi batida. */
  status: React.ReactNode
  tone: "water" | "recovery" | "primary"
  /** Nome da barra para o leitor de tela. */
  label: string
  /** Ícone de "Meta batida", quando o assunto tem o seu. */
  icon?: React.ReactNode
  children?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex flex-col gap-2.5", className)}>
      <div className="flex items-end justify-between gap-3">
        <p className={cn("metric text-4xl", reached && "text-success")}>
          {value}
          <span className="ml-1 text-lg font-semibold text-muted-foreground">/ {goal}</span>
        </p>
        <p className="flex items-center gap-1.5 pb-1 text-sm text-muted-foreground" aria-live="polite">
          {reached ? (
            <>
              {icon ?? <CircleCheckIcon className="size-4 text-success" aria-hidden />}
              <span className="font-medium text-success">Meta batida</span>
            </>
          ) : (
            status
          )}
        </p>
      </div>
      <Progress size="lg" tone={reached ? "success" : tone} value={Math.min(100, pct)} aria-label={label} />
      {children}
    </div>
  )
}
