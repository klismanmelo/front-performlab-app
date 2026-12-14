"use client"

import { InfoIcon } from "lucide-react"

import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import type { InfoTone, MetricInfo } from "@/lib/metric-info"
import { cn } from "@/lib/utils"

const toneDot: Record<InfoTone, string> = {
  good: "bg-success",
  warn: "bg-amber-400",
  bad: "bg-destructive",
  neutral: "bg-muted-foreground",
}

const toneText: Record<InfoTone, string> = {
  good: "text-success",
  warn: "text-amber-400",
  bad: "text-destructive",
  neutral: "text-foreground",
}

/**
 * "ⓘ" ao lado do título de um card. Abre ao passar o mouse (desktop) ou ao
 * tocar (iPad/iPhone) e explica o número: o que é, por que está assim e o que
 * fazer em cada faixa, com a faixa atual destacada.
 */
export function InfoHint({ info, className }: { info: MetricInfo; className?: string }) {
  const { title, what, now, zones, current, tips } = info
  const active = zones && current != null ? zones[current] : null

  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={200}
        closeDelay={150}
        aria-label={`Entenda: ${title}`}
        className={cn(
          // Área de toque de 32px sem mexer no layout do título.
          "relative -my-1.5 inline-grid size-7 shrink-0 cursor-help place-items-center rounded-full align-middle text-muted-foreground/70 transition-colors after:absolute after:-inset-1 hover:text-foreground focus-visible:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none data-popup-open:bg-muted data-popup-open:text-foreground",
          className
        )}
      >
        <InfoIcon className="size-4" />
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={6}
        className="max-h-[min(32rem,var(--available-height))] w-[min(22rem,calc(100vw-1.5rem))] gap-3 overflow-y-auto p-4"
      >
        <div className="flex flex-col gap-1">
          <PopoverTitle className="font-heading text-base font-bold">{title}</PopoverTitle>
          <p className="text-[13px] leading-relaxed text-muted-foreground">{what}</p>
        </div>

        {(now || active) && (
          <div className="flex flex-col gap-1.5 rounded-lg bg-muted/60 p-3">
            <p className="text-[11px] font-medium tracking-[0.12em] text-muted-foreground uppercase">Agora</p>
            {active && (
              <p className={cn("flex items-center gap-1.5 text-sm font-semibold", toneText[active.tone])}>
                <span className={cn("size-2 rounded-full", toneDot[active.tone])} aria-hidden />
                {active.label}
                {active.range && <span className="font-normal text-muted-foreground">· {active.range}</span>}
              </p>
            )}
            {now && <p className="text-[13px] leading-relaxed">{now}</p>}
            {active && (
              <p className="text-[13px] leading-relaxed">
                <span className="font-semibold">O que fazer: </span>
                {active.tip}
              </p>
            )}
          </div>
        )}

        {zones && zones.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <p className="text-[11px] font-medium tracking-[0.12em] text-muted-foreground uppercase">Faixas</p>
            <ul className="flex flex-col gap-1">
              {zones.map((z, i) => (
                <li
                  key={z.label}
                  aria-current={i === current ? "true" : undefined}
                  className={cn(
                    "grid grid-cols-[auto_1fr] gap-x-2 rounded-md px-2 py-1.5 text-[13px]",
                    i === current ? "bg-muted ring-1 ring-foreground/15" : "text-muted-foreground"
                  )}
                >
                  <span className={cn("mt-1.5 size-2 rounded-full", toneDot[z.tone])} aria-hidden />
                  <span>
                    <span className={cn("font-medium", i === current && "text-foreground")}>{z.label}</span>
                    {z.range && <span className="tabular-nums"> · {z.range}</span>}
                    {i === current && <span className="sr-only"> (você está aqui)</span>}
                    {i !== current && <span className="block text-xs leading-snug">{z.tip}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {tips && tips.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <p className="text-[11px] font-medium tracking-[0.12em] text-muted-foreground uppercase">Dicas</p>
            <ul className="flex list-disc flex-col gap-1 pl-4 text-[13px] leading-relaxed marker:text-primary">
              {tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
