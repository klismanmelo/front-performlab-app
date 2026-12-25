import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import { WatchIcon } from "lucide-react"

import { EmptyState } from "@/components/app/empty-state"
import { PageHeader } from "@/components/app/page-header"
import { StravaLogo } from "@/components/app/strava-logo"
import { WorkoutShareButton } from "@/components/compartilhar/share-buttons"
import { BackToHistory, StatGrid, WatchCard } from "@/components/historico/detail-parts"
import { OriginBadge } from "@/components/historico/origin-badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { formatNumber } from "@/lib/format"
import { getSessionDetail } from "@/lib/services/history"
import { requirePageSession } from "@/lib/services/session"
import { placeLabel, weatherDetails, weatherShort } from "@/lib/weather"

export const metadata: Metadata = { title: "Sessão" }

const kindLabels: Record<string, string> = {
  GYM: "Academia",
  FOOTBALL: "Futebol",
  CARDIO: "Cardio",
  RECOVERY: "Recuperação",
  OTHER: "Outro",
}

export default function SessionPage({ searchParams }: PageProps<"/historico/sessao">) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Session searchParams={searchParams} />
    </Suspense>
  )
}

async function Session({ searchParams }: Pick<PageProps<"/historico/sessao">, "searchParams">) {
  await connection()
  const id = (await searchParams).id
  if (typeof id !== "string") notFound()
  await requirePageSession(`/historico/sessao?id=${encodeURIComponent(id)}`)
  const s = await getSessionDetail(id)
  if (!s) notFound()

  const volume = s.exercises.reduce((a, e) => a + e.volumeKg, 0)

  return (
    <>
      <BackToHistory />
      <PageHeader
        eyebrow={`${s.dayLabel} · ${s.timed ? `${s.startTime}–${s.endTime}` : `salvo às ${s.endTime}`} · ${s.code}`}
        title={s.title}
        actions={
          <>
            <OriginBadge origin={s.origin} />
            <WorkoutShareButton sessionId={s.id} className="text-muted-foreground" />
          </>
        }
      />

      <div className="flex flex-col gap-3 md:gap-4">
        <StatGrid
          stats={[
            { label: "Duração", value: s.durationMin ? `${s.durationMin} min` : "—", hint: kindLabels[s.kind] },
            { label: "RPE", value: s.rpe ? `${s.rpe}` : "—", hint: "Esforço anotado (1–10)" },
            { label: "Carga", value: s.load ? `${s.load}` : "—", hint: "UA (duração × RPE)" },
            volume > 0
              ? { label: "Volume", value: formatNumber(volume, 0), hint: "kg (reps × carga)" }
              : { label: "Energia / dor", value: `${s.energy ?? "—"} / ${s.soreness ?? "—"}`, hint: "Energia 1–5 · dor 0–10" },
          ]}
        />

        {s.exercises.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Exercícios</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="divide-y">
                {s.exercises.map((e) => (
                  <li key={e.id} className="flex items-baseline justify-between gap-3 py-2 text-sm first:pt-0 last:pb-0">
                    <span className="font-medium">{e.name}</span>
                    <span className="text-right text-muted-foreground tabular-nums">{e.line}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {(s.notes || s.equipment.length > 0 || s.weather || s.stravaActivityId || (volume > 0 && (s.energy || s.soreness))) && (
          <Card>
            <CardHeader>
              <CardTitle>Detalhes</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              {s.notes && <p className="whitespace-pre-line">{s.notes}</p>}
              {volume > 0 && (s.energy || s.soreness) && (
                <p className="text-muted-foreground">
                  Energia {s.energy ?? "—"}/5 · dor muscular {s.soreness ?? "—"}/10
                </p>
              )}
              {s.equipment.length > 0 && <p className="text-muted-foreground">Equipamento: {s.equipment.join(", ")}</p>}
              {s.weather && (
                <p className="text-muted-foreground">
                  Clima: {weatherShort(s.weather)} · {weatherDetails(s.weather)} ({placeLabel(s.weather)})
                </p>
              )}
              {s.stravaActivityId && (
                <a
                  href={`https://www.strava.com/activities/${s.stravaActivityId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-fit items-center gap-1.5 font-medium text-strava underline-offset-4 hover:underline"
                >
                  <StravaLogo className="size-4" />
                  Ver no Strava
                </a>
              )}
            </CardContent>
          </Card>
        )}

        {s.watch ? (
          <WatchCard watch={s.watch} title="Apple Watch nesta sessão" />
        ) : (
          <Card>
            <CardContent>
              <EmptyState icon={WatchIcon} title="Sem dados do Apple Watch nesta sessão">
                Quando um treino do relógio cai no mesmo horário, a FC e as calorias aparecem aqui.
              </EmptyState>
            </CardContent>
          </Card>
        )}
      </div>
    </>
  )
}
