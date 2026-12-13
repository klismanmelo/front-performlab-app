import { Suspense } from "react"
import type { Metadata } from "next"
import { connection } from "next/server"

import { EvolutionDashboard } from "@/components/evolucao/evolution-dashboard"
import { Skeleton } from "@/components/ui/skeleton"
import { getEvolution, getStravaEvolution } from "@/lib/services/evolution"
import { requirePageSession } from "@/lib/services/session"

export const metadata: Metadata = { title: "Evolução" }

export default function EvolucaoPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-4" aria-busy="true" aria-label="Carregando evolução">
          <Skeleton className="h-12 w-1/2" />
          <Skeleton className="h-80" />
          <Skeleton className="h-64" />
        </div>
      }
    >
      <Evolucao />
    </Suspense>
  )
}

async function Evolucao() {
  await connection()
  await requirePageSession("/evolucao")
  // O Strava chega depois (Suspense na tela), sem segurar o resto.
  const strava = getStravaEvolution()
  return <EvolutionDashboard data={await getEvolution()} strava={strava} />
}
