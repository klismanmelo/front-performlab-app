"use client"

import { useState } from "react"

import { formatSleep } from "@/lib/format"
import { cn } from "@/lib/utils"
import { dayName, type WeekDayFacts } from "@/lib/weekly-summary"

export const LOAD_KINDS = [
  { key: "gym", label: "Academia", color: "bg-primary" },
  { key: "football", label: "Futebol", color: "bg-football" },
  { key: "other", label: "Outros", color: "bg-foreground" },
] as const

const totalOf = (d: WeekDayFacts) => d.gym + d.football + d.other

/** Carga de cada dia, empilhada por tipo. Tocar, passar o mouse ou focar num dia mostra o que aconteceu nele. */
export function WeekBars({ days }: { days: WeekDayFacts[] }) {
  const max = Math.max(1, ...days.map(totalOf))
  const peak = days.reduce((a, d) => (totalOf(d) > totalOf(a) ? d : a), days[0])
  const [selected, setSelected] = useState(peak.key)
  const day = days.find((d) => d.key === selected) ?? peak
  const used = LOAD_KINDS.filter((k) => days.some((d) => d[k.key] > 0))
  const facts = [
    totalOf(day) ? `Carga ${totalOf(day)} UA` : null,
    day.sleepMin ? `Dormiu ${formatSleep(day.sleepMin)}` : null,
    day.readiness !== null ? `Prontidão ${day.readiness}` : null,
  ].filter(Boolean)

  return (
    <div>
      <div className="grid grid-cols-7 gap-1 sm:gap-3">
        {days.map((d, i) => {
          const total = totalOf(d)
          const active = d.key === day.key
          const parts = LOAD_KINDS.filter((k) => d[k.key] > 0)
          return (
            <button
              key={d.key}
              type="button"
              aria-pressed={active}
              aria-label={`${dayName(d.day)}: ${d.title}${total ? `, carga ${total}` : ""}`}
              onClick={() => setSelected(d.key)}
              onPointerEnter={(e) => e.pointerType === "mouse" && setSelected(d.key)}
              onFocus={() => setSelected(d.key)}
              className={cn(
                "flex flex-col items-center gap-2 rounded-xl px-1 pt-3 pb-2 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active && "bg-foreground/[0.07]"
              )}
            >
              <span className="flex h-36 w-7 flex-col justify-end sm:h-52 sm:w-11">
                <span className="week-grow flex h-full flex-col-reverse gap-0.5" style={{ "--i": i } as React.CSSProperties}>
                  {parts.map((k, j) => (
                    <span
                      key={k.key}
                      className={cn("w-full", k.color, j === parts.length - 1 && "rounded-t-[4px]")}
                      style={{ height: `${Math.max(3, (d[k.key] / max) * 100)}%` }}
                    />
                  ))}
                  {!total && <span className="h-1 w-full rounded-full bg-foreground/15" />}
                </span>
              </span>
              <span className={cn("text-sm", active ? "font-semibold text-foreground" : "text-muted-foreground")}>{d.day}</span>
            </button>
          )
        })}
      </div>

      {used.length > 1 && (
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground" aria-label="Legenda">
          {used.map((k) => (
            <li key={k.key} className="flex items-center gap-2">
              <span className={cn("size-2.5 rounded-[3px]", k.color)} />
              {k.label}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 min-h-20 border-l-2 border-primary pl-4" aria-live="polite">
        <p className="font-heading text-xl font-bold text-balance sm:text-2xl">
          <span className="capitalize">{dayName(day.day)}</span>: {day.missed ? `${day.title} (não feito)` : day.title}
        </p>
        {facts.length > 0 && <p className="mt-1 text-muted-foreground">{facts.join(" · ")}</p>}
      </div>
    </div>
  )
}

/** Barrinhas da semana, só decorativas, para os cartões da galeria. */
export function MiniWeekBars({ days, className }: { days: WeekDayFacts[]; className?: string }) {
  const max = Math.max(1, ...days.map(totalOf))
  return (
    <div className={cn("flex h-12 items-end gap-1", className)} aria-hidden>
      {days.map((d) => {
        const parts = LOAD_KINDS.filter((k) => d[k.key] > 0)
        return (
          <span key={d.key} className="flex h-full w-2.5 flex-col-reverse gap-px">
            {parts.map((k, j) => (
              <span
                key={k.key}
                className={cn("w-full", k.color, j === parts.length - 1 && "rounded-t-[3px]")}
                style={{ height: `${Math.max(6, (d[k.key] / max) * 100)}%` }}
              />
            ))}
            {!parts.length && <span className="h-0.5 w-full bg-foreground/20" />}
          </span>
        )
      })}
    </div>
  )
}
