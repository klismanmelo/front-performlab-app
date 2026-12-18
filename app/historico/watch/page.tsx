import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { connection } from "next/server"

import { PageHeader } from "@/components/app/page-header"
import { WorkoutShareButton } from "@/components/compartilhar/share-buttons"
import { BackToHistory, StatGrid, WatchCard } from "@/components/historico/detail-parts"
import { OriginBadge } from "@/components/historico/origin-badge"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { formatNumber } from "@/lib/format"
import { getWatchDetail } from "@/lib/services/history"
import { requirePageSession } from "@/lib/services/session"

export const metadata: Metadata = { title: "Treino do Apple Watch" }

export default function WatchWorkoutPage({ searchParams }: PageProps<"/historico/watch">) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <WatchWorkout searchParams={searchParams} />
    </Suspense>
  )
}

async function WatchWorkout({ searchParams }: Pick<PageProps<"/historico/watch">, "searchParams">) {
  await connection()
  const id = (await searchParams).id
  if (typeof id !== "string") notFound()
  await requirePageSession(`/historico/watch?id=${encodeURIComponent(id)}`)
  const w = await getWatchDetail(id)
  if (!w) notFound()

  return (
    <>
      <BackToHistory />
      <PageHeader
        eyebrow={`${w.dayLabel} · ${w.startTime}`}
        title={w.title}
        actions={
          <>
            <OriginBadge origin={w.session ? "APP_WATCH" : "WATCH"} />
            <WorkoutShareButton sessionId={w.session?.id ?? id} className="text-muted-foreground" />
          </>
        }
      />

      <div className="flex flex-col gap-3 md:gap-4">
        {w.session ? (
          <Card>
            <CardContent className="text-sm">
              Este treino é a sessão{" "}
              <Link href={`/historico/sessao?id=${w.session.id}`} className="font-medium underline underline-offset-4">
                {w.session.title}
              </Link>
              , registrada no Prime Atleta. Lá ficam o RPE e os exercícios que você anotou.
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="text-sm text-muted-foreground">
              Treino só do Apple Watch: não tem sessão no Prime Atleta. Ele já conta em “Esta semana” e na carga, com o
              RPE estimado pela FC.
            </CardContent>
          </Card>
        )}

        <StatGrid
          stats={[
            { label: "Duração", value: `${w.durationMin} min`, hint: `${w.startTime}–${w.endTime}` },
            { label: "FC média", value: w.avgHr ? `${w.avgHr}` : "—", hint: w.maxHr ? `Máx. ${w.maxHr} bpm` : undefined },
            {
              label: w.distanceKm ? "Distância" : "Calorias ativas",
              value: w.distanceKm ? `${formatNumber(w.distanceKm, 2)} km` : w.kcal ? `${w.kcal}` : "—",
              hint: w.distanceKm && w.kcal ? `${w.kcal} kcal` : w.kcal ? "kcal" : undefined,
            },
            {
              label: "Carga estimada",
              value: `${w.estimatedLoad}`,
              hint: `UA · RPE ~${w.estimatedRpe} pela FC`,
            },
          ]}
        />

        <WatchCard watch={w} title="Dados do relógio" />
      </div>
    </>
  )
}
