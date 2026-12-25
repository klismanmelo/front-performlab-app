import { cn } from "@/lib/utils"

const tones = { water: "stroke-water", recovery: "stroke-recovery" }

/** Anel pequeno de progresso com o ícone do assunto no meio, usado nos atalhos. */
export function ProgressRing({
  pct,
  reached,
  tone,
  children,
}: {
  pct: number
  reached: boolean
  tone: keyof typeof tones
  children: React.ReactNode
}) {
  const r = 13
  const c = 2 * Math.PI * r
  return (
    <span className="relative grid size-8 shrink-0 place-items-center" aria-hidden>
      <svg viewBox="0 0 32 32" className="absolute inset-0 size-full -rotate-90">
        <circle cx="16" cy="16" r={r} fill="none" strokeWidth="3" className="stroke-muted" />
        <circle
          cx="16"
          cy="16"
          r={r}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct / 100)}
          className={cn(
            "transition-[stroke-dashoffset] duration-(--duration-slow) motion-reduce:transition-none",
            reached ? "stroke-success" : tones[tone]
          )}
        />
      </svg>
      {children}
    </span>
  )
}
