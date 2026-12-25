import { MARK_A, MARK_PRIME } from "@/lib/brand-mark"
import { cn } from "@/lib/utils"

/** Símbolo do Prime Atleta, o A′. Mesmo desenho de public/logo. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={cn("size-7 shrink-0", className)}>
      <path d={MARK_A} className="fill-foreground" />
      <path d={MARK_PRIME} className="fill-primary" />
    </svg>
  )
}

export function Brand({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 font-heading text-lg whitespace-nowrap font-bold tracking-tight text-foreground",
        className
      )}
    >
      <BrandMark />
      <span>
        PRIME <span className="text-primary">ATLETA</span>
      </span>
    </span>
  )
}
