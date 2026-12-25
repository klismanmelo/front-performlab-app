import type { LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"

const variants = {
  /** Solta em um cartão ou lista. */
  solid: "rounded-lg bg-muted/50 hover:bg-muted",
  /** Convite para completar algo que falta. */
  dashed: "rounded-lg border border-dashed hover:bg-muted/40",
  /** Dentro de uma lista que já tem contorno e divisórias. */
  plain: "hover:bg-muted/40 focus-visible:ring-inset",
}

/** Linha inteira que é um botão: ícone, título, detalhe e o que acontece ao tocar. */
export function ActionRow({
  icon: Icon,
  iconClassName,
  title,
  detail,
  trailing,
  variant = "solid",
  className,
  ...props
}: Omit<React.ComponentProps<"button">, "title"> & {
  icon?: LucideIcon
  iconClassName?: string
  title: React.ReactNode
  detail?: React.ReactNode
  trailing?: React.ReactNode
  variant?: keyof typeof variants
}) {
  return (
    <button
      type="button"
      className={cn(
        "flex min-h-(--control) w-full items-center gap-3 px-3 py-2.5 text-left text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        className
      )}
      {...props}
    >
      {Icon && <Icon className={cn("size-5 shrink-0 text-muted-foreground", iconClassName)} aria-hidden />}
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{title}</span>
        {detail && <span className="block text-xs text-muted-foreground">{detail}</span>}
      </span>
      {trailing && <span className="shrink-0">{trailing}</span>}
    </button>
  )
}
