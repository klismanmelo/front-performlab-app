import { cn } from "@/lib/utils"

/** Símbolo do Prime Atleta: o "P" itálico com o raio. Mesmo desenho de public/logo. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={cn("size-7 shrink-0", className)}>
      <g transform="translate(11 -2) skewX(-9)">
        <rect x="20" y="14" width="18" height="72" rx="3" fill="#F4F6F8" />
        <path d="M29 23 H56 A18 18 0 0 1 56 59 H29" fill="none" stroke="#F4F6F8" strokeWidth="18" />
        <path
          d="M66 50 L47 78 H59 L51 98 L78 66 H65 L72 50 Z"
          fill="#C6F135"
          stroke="var(--background, #0D1117)"
          strokeWidth="3.5"
          strokeLinejoin="round"
          paintOrder="stroke"
        />
      </g>
    </svg>
  )
}

export function Brand({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 font-heading text-lg font-bold tracking-tight text-foreground",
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
