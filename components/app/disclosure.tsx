import { ChevronDownIcon } from "lucide-react"

import { cn } from "@/lib/utils"

const variants = {
  /** Uma linha discreta dentro de um cartão ou acima de uma lista. */
  inline: {
    root: "",
    summary: "min-h-(--control) gap-2 rounded-md text-sm text-muted-foreground hover:text-foreground",
  },
  /** Um cartão que abre. */
  card: {
    root: "rounded-xl bg-card text-sm ring-1 ring-foreground/10",
    summary: "min-h-14 gap-3 rounded-xl p-4 transition-colors hover:bg-muted/40",
  },
}

/** Conteúdo que fica fechado até a pessoa pedir. Usa <details>: funciona sem JavaScript e com teclado. */
export function Disclosure({
  label,
  trailing,
  variant = "inline",
  summaryClassName,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"details">, "className"> & {
  label: React.ReactNode
  /** Selo ou valor entre o rótulo e a seta. */
  trailing?: React.ReactNode
  variant?: keyof typeof variants
  className?: string
  summaryClassName?: string
}) {
  const v = variants[variant]
  return (
    <details className={cn(v.root, className)} {...props}>
      <summary
        className={cn(
          "flex cursor-pointer list-none items-center outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden",
          v.summary,
          summaryClassName
        )}
      >
        {label}
        {trailing}
        <ChevronDownIcon
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none [details[open]>summary>&]:rotate-180"
        />
      </summary>
      {children}
    </details>
  )
}
