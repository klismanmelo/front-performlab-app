"use client"

import { cn } from "@/lib/utils"
import { useCountUp, useInView } from "./use-in-view"

/** Anel da Prontidão que enche e conta até `score` quando aparece na tela. */
export function ScoreRing({
  score,
  size = 120,
  stroke = 10,
  color = "var(--primary)",
  className,
  numberClassName,
  label,
  hideNumber,
}: {
  score: number
  size?: number
  stroke?: number
  color?: string
  className?: string
  numberClassName?: string
  /** Texto do anel para leitores de tela (padrão: prontidão). */
  label?: string
  hideNumber?: boolean
}) {
  const [ref, inView] = useInView<HTMLDivElement>(0.3)
  const value = useCountUp(score, inView)
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r

  return (
    <div ref={ref} className={cn("relative shrink-0", className)} style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="size-full -rotate-90" role="img" aria-label={label ?? `Prontidão ${score} de 100`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - value / 100)}
          style={{ transition: "stroke 400ms" }}
        />
      </svg>
      {!hideNumber && <span
        className={cn(
          "absolute inset-0 grid place-items-center font-heading text-3xl font-bold tabular-nums",
          numberClassName
        )}
      >
        {Math.round(value)}
      </span>}
    </div>
  )
}
