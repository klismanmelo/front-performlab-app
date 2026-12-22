"use client"

import Image from "next/image"
import Link from "next/link"
import { ArrowRightIcon, PlayIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { useIsNewWeek } from "./seen-week"

/**
 * Chamada para o resumo da última semana fechada: o cartaz do evento. Na tela
 * Atleta leva também à lista de semanas; na lista, é o destaque do topo.
 */
export function WeekPremiere({
  start,
  rangeLabel,
  headline,
  teaser,
  showAll,
  className,
}: {
  start: string
  rangeLabel: string
  headline: [string, string]
  /** "5 treinos · 2 jogos · 1 recorde" */
  teaser: string
  showAll?: boolean
  className?: string
}) {
  const isNew = useIsNewWeek(start)
  return (
    <section
      aria-label="Resumo da semana"
      className={cn("group relative isolate overflow-hidden rounded-2xl border border-primary/25 p-5 sm:p-8 lg:p-10", className)}
    >
      <Image
        src="/landing/foto-futebol-noite.webp"
        alt=""
        fill
        priority
        sizes="(min-width: 1024px) 70vw, 100vw"
        className="-z-20 object-cover object-[50%_65%] transition-transform duration-1000 group-hover:scale-105 motion-reduce:transition-none"
      />
      <div className="absolute inset-0 -z-10 bg-linear-to-r from-background via-background/75 to-background/10" />
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-foreground/85">
        {isNew && <span className="-skew-x-[9deg] rounded-sm bg-primary px-2 py-0.5 font-bold text-primary-foreground">Novo</span>}
        Resumo da semana, {rangeLabel}
      </p>
      <h2 className="mt-3 text-4xl leading-[0.98] font-bold tracking-[-0.035em] sm:text-5xl lg:text-6xl">
        {headline[0]}
        <br />
        <span className="text-primary">{headline[1]}</span>
      </h2>
      <p className="mt-3 text-foreground/80">{teaser}</p>
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Link
          href={`/atleta/semanas/resumo?semana=${start}`}
          className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 font-semibold text-primary-foreground transition-transform hover:scale-[1.03] active:scale-[0.98]"
        >
          <PlayIcon className="size-4 fill-current" />
          Ver minha semana
        </Link>
        {showAll && (
          <Link href="/atleta/semanas" className="inline-flex h-11 items-center gap-1.5 font-medium hover:underline">
            Resumos semanais
            <ArrowRightIcon className="size-4" />
          </Link>
        )}
      </div>
    </section>
  )
}
