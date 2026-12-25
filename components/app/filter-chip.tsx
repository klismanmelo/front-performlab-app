import Link from "next/link"

import { cn } from "@/lib/utils"

/** Filtro que muda o endereço da tela. O ativo leva a cor da marca. */
export function FilterChip({
  active,
  className,
  ...props
}: Omit<React.ComponentProps<typeof Link>, "className"> & { active: boolean; className?: string }) {
  return (
    <Link
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={cn(
        "relative touch-target flex h-(--control-sm) items-center rounded-full border px-4 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        active ? "border-primary bg-primary font-semibold text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
        className
      )}
      {...props}
    />
  )
}
