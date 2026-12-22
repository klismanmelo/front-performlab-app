import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { connection } from "next/server"

import { BrandMark } from "@/components/app/brand"
import { WeekShow } from "@/components/resumo/week-show"
import { Button } from "@/components/ui/button"
import { weekRangeLabel } from "@/lib/dates"
import { requirePageSession } from "@/lib/services/session"
import { getWeekSummary, lastClosedWeek, parseWeek } from "@/lib/services/weekly-summary"

export const metadata: Metadata = { title: "Resumo da semana" }

export default function ResumoPage({ searchParams }: PageProps<"/atleta/semanas/resumo">) {
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 grid place-items-center" aria-busy="true" aria-label="Preparando a sua semana">
          <BrandMark className="size-16 animate-pulse" />
        </div>
      }
    >
      <Resumo searchParams={searchParams} />
    </Suspense>
  )
}

async function Resumo({ searchParams }: Pick<PageProps<"/atleta/semanas/resumo">, "searchParams">) {
  await connection()
  const { semana } = await searchParams
  const requested = parseWeek(semana)
  await requirePageSession(requested ? `/atleta/semanas/resumo?semana=${requested}` : "/atleta/semanas/resumo")
  // Sem semana (ou com uma inválida), abre a última que fechou.
  const start = requested ?? lastClosedWeek()
  const summary = await getWeekSummary(start)

  if (!summary) {
    return (
      <main className="fixed inset-0 grid place-items-center px-6 text-center">
        <div className="max-w-md">
          <BrandMark className="mx-auto size-14" />
          <h1 className="mt-5 text-3xl font-bold text-balance">Nada registrado de {weekRangeLabel(start)}</h1>
          <p className="mt-3 text-muted-foreground">
            O resumo nasce dos seus treinos e das noites medidas pelo relógio. Registre um treino e o próximo já sai com história para contar.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button size="lg" nativeButton={false} render={<Link href="/treino" />}>
              Registrar treino
            </Button>
            <Button size="lg" variant="outline" nativeButton={false} render={<Link href="/atleta/semanas" />}>
              Resumos semanais
            </Button>
          </div>
        </div>
      </main>
    )
  }
  return <WeekShow facts={summary.facts} report={summary.report} rangeLabel={weekRangeLabel(start)} />
}
