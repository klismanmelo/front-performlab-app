import { cn } from "@/lib/utils"

/** `className` pode trocar o tamanho por tela (ex.: "lg:size-36!"); o SVG acompanha. */
export function ReadinessRing({
  score,
  size = 112,
  className,
  numberClassName,
}: {
  score: number | null
  size?: number
  className?: string
  numberClassName?: string
}) {
  const stroke = 10
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const offset = c * (1 - (score ?? 0) / 100)

  return (
    <div className={cn("relative shrink-0", className)} style={{ width: size, height: size }}>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="size-full -rotate-90"
        role="img"
        aria-label={score === null ? "Prontidão sem check-in" : `Prontidão ${score} de 100`}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--muted)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--primary)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <span className={cn("absolute inset-0 grid place-items-center font-heading text-3xl font-bold tabular-nums", numberClassName)}>
        {score ?? "—"}
      </span>
    </div>
  )
}
