import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { connection } from "next/server"
import { ArrowLeftIcon } from "lucide-react"

import { PageHeader } from "@/components/app/page-header"
import { MiniWeekBars } from "@/components/resumo/week-bars"
import { WeekPremiere } from "@/components/resumo/week-premiere"
import { weekTeaser } from "@/components/resumo/week-teaser"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { weekRangeLabel } from "@/lib/dates"
import { requirePageSession } from "@/lib/services/session"
import { listWeekSummaries } from "@/lib/services/weekly-summary"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Resumos semanais" }

export default function SemanasPage() {
  return (
    <>
      <Link href="/atleta" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" />
        Atleta
      </Link>
      <PageHeader title="Resumos semanais" />
      <Suspense
        fallback={
          <div className="flex flex-col gap-4" aria-busy="true" aria-label="Carregando os resumos">
            <Skeleton className="h-72" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Skeleton className="h-44" />
              <Skeleton className="h-44" />
              <Skeleton className="h-44" />
            </div>
          </div>
        }
      >
        <Semanas />
      </Suspense>
    </>
  )
}

async function Semanas() {
  await connection()
  await requirePageSession("/atleta/semanas")
  const { weeks, daysToNext } = await listWeekSummaries()
  const [latest, ...older] = weeks
  const next = daysToNext === 1 ? "amanhã" : `em ${daysToNext} dias`

  if (!latest) {
    return (
      <Card>
        <CardContent>
          <h2 className="text-xl font-bold">O seu primeiro resumo abre {next}</h2>
          <p className="mt-1 text-muted-foreground">
            Toda segunda-feira, a semana que passou vira uma apresentação com ganhos, perdas, evolução e a palavra do treinador. Treine e registre: o resto é com a gente.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      <WeekPremiere
        start={latest.facts.start}
        rangeLabel={weekRangeLabel(latest.facts.start)}
        headline={latest.report.headline}
        teaser={weekTeaser(latest.facts)}
      />
      <p className="mt-4 text-sm text-muted-foreground">O resumo desta semana abre {next}, na segunda-feira.</p>

      {older.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-xl font-bold">Semanas anteriores</h2>
          <ul className="grid gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-3">
            {older.map(({ facts, report }) => (
              <li key={facts.start}>
                <Link
                  href={`/atleta/semanas/resumo?semana=${facts.start}`}
                  className="flex h-full flex-col gap-4 rounded-xl border bg-card p-5 transition-colors hover:border-primary/50 focus-visible:border-primary/50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm text-muted-foreground">{weekRangeLabel(facts.start)}</p>
                    {report.score !== null && (
                      <span
                        aria-label={`Nota ${report.score}`}
                        className={cn("font-heading text-3xl leading-none font-bold", report.score >= 55 ? "text-primary" : "text-warning")}
                      >
                        {report.score}
                      </span>
                    )}
                  </div>
                  <p className="font-heading text-xl leading-tight font-bold">{report.headline.join(" ")}</p>
                  <div className="mt-auto flex items-end justify-between gap-3">
                    <p className="text-sm text-muted-foreground">{weekTeaser(facts)}</p>
                    <MiniWeekBars days={facts.days} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
