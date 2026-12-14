import { cn } from "@/lib/utils"

/**
 * Selo de "meta de água batida": gota cheia com um check. Usado no card de
 * água, no "Esta semana" e no botão rápido. Sem texto visível, então leva
 * `aria-label` (ou fica decorativo com `decorative`).
 */
export function WaterGoalIcon({ className, decorative }: { className?: string; decorative?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn("size-4 shrink-0", className)}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "Meta de água batida"}
      aria-hidden={decorative || undefined}
    >
      {!decorative && <title>Meta de água batida</title>}
      <path
        d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7"
        className="fill-sky-400 stroke-sky-400"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <path
        d="m9 15 2 2 4-4"
        fill="none"
        className="stroke-background"
        strokeWidth={2.25}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
