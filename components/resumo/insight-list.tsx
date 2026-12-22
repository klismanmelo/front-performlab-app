import {
  CalendarDaysIcon,
  CheckIcon,
  ClipboardCheckIcon,
  DropletsIcon,
  DumbbellIcon,
  FlameIcon,
  FlowerIcon,
  GaugeIcon,
  GoalIcon,
  HeartPulseIcon,
  MoonIcon,
  RepeatIcon,
  TrophyIcon,
  type LucideIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import type { IconKey, Insight } from "@/lib/weekly-summary"

const ICONS: Record<IconKey, LucideIcon> = {
  trophy: TrophyIcon,
  check: CheckIcon,
  dumbbell: DumbbellIcon,
  gauge: GaugeIcon,
  moon: MoonIcon,
  heart: HeartPulseIcon,
  drop: DropletsIcon,
  flower: FlowerIcon,
  goal: GoalIcon,
  flame: FlameIcon,
  clipboard: ClipboardCheckIcon,
  calendar: CalendarDaysIcon,
  repeat: RepeatIcon,
}

export function InsightIcon({ icon, className }: { icon: IconKey; className?: string }) {
  const Icon = ICONS[icon]
  return <Icon className={className} aria-hidden />
}

/**
 * Ganhos, perdas e aprendizados. O primeiro item é o mais importante da semana
 * e aparece grande; os outros vêm em linhas.
 */
export function InsightList({ items, tone }: { items: Insight[]; tone: "win" | "loss" | "learn" }) {
  const [first, ...rest] = items
  const accent = { win: "text-primary", loss: "text-amber-400", learn: "text-foreground" }[tone]
  return (
    <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-16">
      <div className="week-in" style={{ "--i": 1 } as React.CSSProperties}>
        <InsightIcon icon={first.icon} className={cn("size-8", accent)} />
        {first.figure && (
          <p className={cn("mt-3 font-heading text-6xl leading-none font-bold tracking-tighter sm:text-7xl xl:text-8xl", accent)}>
            {first.figure}
          </p>
        )}
        <h3 className="mt-4 text-2xl font-bold text-balance sm:text-3xl">{first.title}</h3>
        <p className="mt-2 max-w-md text-base text-pretty text-foreground/75 sm:text-lg">{first.detail}</p>
      </div>
      {rest.length > 0 && (
        <ul className="divide-y divide-foreground/12 border-y border-foreground/12">
          {rest.map((it, i) => (
            <li key={it.key} className="week-in flex gap-4 py-4 sm:py-5" style={{ "--i": i + 3 } as React.CSSProperties}>
              <InsightIcon icon={it.icon} className={cn("mt-1 size-5 shrink-0", accent)} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="text-lg leading-snug font-bold">{it.title}</h3>
                  {it.figure && <span className="shrink-0 font-heading text-lg font-bold">{it.figure}</span>}
                </div>
                <p className="mt-1 text-sm text-pretty text-foreground/70 sm:text-base">{it.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
