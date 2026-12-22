import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { connection } from "next/server"
import { ArrowRightIcon } from "lucide-react"

import { AppleHealthCard } from "@/components/atleta/apple-health-card"
import { IphoneSyncCard } from "@/components/atleta/iphone-sync-card"
import { CheckInForm } from "@/components/atleta/check-in-form"
import { MeasurementsForm } from "@/components/atleta/measurements-form"
import { ProfileDialog } from "@/components/atleta/profile-dialog"
import { StravaCard } from "@/components/atleta/strava-card"
import { WeekPremiere } from "@/components/resumo/week-premiere"
import { weekTeaser } from "@/components/resumo/week-teaser"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { weekRangeLabel } from "@/lib/dates"
import { formatNumber } from "@/lib/format"
import { getHealthImportStatus } from "@/lib/services/apple-health"
import { getAthleteProfile } from "@/lib/services/athlete"
import { getCheckIn } from "@/lib/services/check-ins"
import { getCuratorOrNull } from "@/lib/services/curation"
import { listMeasurements, nextMeasurementLabel } from "@/lib/services/measurements"
import { requirePageSession } from "@/lib/services/session"
import { getStravaStatus, recentSessionLinks } from "@/lib/services/strava"
import { listSyncDevices } from "@/lib/services/sync-devices"
import { getWeekSummary, lastClosedWeek } from "@/lib/services/weekly-summary"

export const metadata: Metadata = { title: "Atleta" }

export default function AtletaPage({ searchParams }: PageProps<"/atleta">) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-4" aria-busy="true" aria-label="Carregando perfil">
          <Skeleton className="h-32" />
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-96" />
            <Skeleton className="h-96" />
          </div>
        </div>
      }
    >
      <Atleta searchParams={searchParams} />
    </Suspense>
  )
}

/** Resumos semanais: o cartaz da última semana fechada. */
async function UltimaSemana() {
  const start = lastClosedWeek()
  const summary = await getWeekSummary(start)
  if (!summary) {
    return (
      <Link
        href="/atleta/semanas"
        className="mb-4 flex items-center justify-between gap-4 rounded-xl border bg-card p-5 transition-colors hover:border-primary/50"
      >
        <span>
          <span className="block font-heading text-lg font-bold">Resumos semanais</span>
          <span className="text-sm text-muted-foreground">Toda segunda-feira, a sua semana vira uma apresentação.</span>
        </span>
        <ArrowRightIcon className="size-5 shrink-0 text-primary" />
      </Link>
    )
  }
  return (
    <WeekPremiere
      className="mb-4"
      showAll
      start={start}
      rangeLabel={weekRangeLabel(start)}
      headline={summary.report.headline}
      teaser={weekTeaser(summary.facts)}
    />
  )
}

async function Atleta({ searchParams }: Pick<PageProps<"/atleta">, "searchParams">) {
  await connection()
  await requirePageSession("/atleta")
  // Resultado da conexão com o Strava (?strava=conectado, cancelado...).
  const { strava: stravaNotice } = await searchParams
  const [athlete, checkIn, [lastMeasurement], nextMeasurement, strava, sessionLinks, health, curator, syncDevices] = await Promise.all([
    getAthleteProfile(),
    getCheckIn(),
    listMeasurements(1),
    nextMeasurementLabel(),
    getStravaStatus(),
    recentSessionLinks(),
    getHealthImportStatus(),
    getCuratorOrNull(),
    listSyncDevices(),
  ])

  const profile = [
    { label: "Idade", value: athlete.age ?? "—" },
    { label: "Altura", value: athlete.heightCm ? `${formatNumber(athlete.heightCm, 0)} cm` : "—" },
    { label: "Posição", value: athlete.position ?? "—" },
    { label: "Pé", value: athlete.dominantFootLabel ?? "—" },
  ]

  return (
    <>
      <Suspense fallback={<Skeleton className="mb-4 h-64" />}>
        <UltimaSemana />
      </Suspense>

      <Card>
        <CardContent className="flex flex-col gap-5 md:flex-row md:items-center">
          <div className="flex items-center gap-4">
            <Avatar className="size-16 md:size-20">
              <AvatarFallback className="bg-primary font-heading text-2xl font-bold text-primary-foreground">
                {athlete.initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold md:text-3xl">{athlete.name}</h1>
              <div className="mt-2">
                <ProfileDialog profile={athlete} />
              </div>
            </div>
          </div>
          <dl className="grid grid-cols-4 gap-2 md:ml-auto md:w-auto">
            {profile.map((p) => (
              <div key={p.label} className="rounded-lg bg-muted/60 px-3 py-2 md:min-w-20">
                <dt className="text-[11px] text-muted-foreground">{p.label}</dt>
                <dd className="truncate font-heading font-bold">{p.value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <div className="mt-3 grid gap-3 md:mt-4 md:gap-4 lg:grid-cols-2">
        {curator && (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-lg font-bold">Curadoria de exercícios</CardTitle>
              <CardDescription>Revise e aprove os exercícios do catálogo antes de chegarem aos atletas.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button nativeButton={false} render={<Link href="/curadoria" />}>
                Abrir curadoria
              </Button>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-bold">Check-in diário</CardTitle>
            <CardDescription>30 segundos ao acordar · alimenta a prontidão</CardDescription>
          </CardHeader>
          <CardContent>
            <CheckInForm today={checkIn} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-bold">Medidas corporais</CardTitle>
            <CardDescription>{nextMeasurement}</CardDescription>
          </CardHeader>
          <CardContent>
            <MeasurementsForm last={lastMeasurement ?? null} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg font-bold">App do iPhone</CardTitle>
            <CardDescription>
              O app Prime Atleta do iPhone mostra o resumo do dia (prontidão, carga, água e treinos), registra água
              até sem internet e envia o Apple Health sozinho: sono, VFC, FC de repouso, VO2máx, peso, água e os
              treinos do Apple Watch. Sem exportar arquivo.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <IphoneSyncCard devices={syncDevices} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg font-bold">Apple Health</CardTitle>
            <CardDescription>
              Sem o app do iPhone: sono (AutoSleep ou Watch), VFC, FC de repouso, VO2máx e peso pelo arquivo exportado
              no Health Auto Export. Alimenta a prontidão e o card de sono do Painel.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AppleHealthCard status={health} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg font-bold">Strava</CardTitle>
            <CardDescription>
              Opcional. Com o Strava conectado, cada treino é ligado à atividade pelo horário; o código da sessão e
              as cargas vão para a descrição. Só o ID da atividade fica guardado aqui.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <StravaCard status={strava} sessions={sessionLinks} notice={typeof stravaNotice === "string" ? stravaNotice : undefined} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-bold">Zonas de frequência cardíaca</CardTitle>
            <CardDescription>
              {athlete.heartRate.max
                ? `FC máx. ${athlete.heartRate.max} bpm (${athlete.heartRate.source === "informada" ? "informada" : "estimada pela idade"})`
                : "Informe a data de nascimento ou a FC máxima no perfil"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-3">
              {athlete.heartRate.zones.map((z) => (
                <li key={z.zone} className="grid grid-cols-[2rem_1fr_4.5rem] items-center gap-3 text-sm">
                  <span className="font-heading font-semibold">{z.zone}</span>
                  <div className="flex flex-col gap-1">
                    <span className="h-2 rounded-full" style={{ background: z.color }} />
                    <span className="text-[11px] text-muted-foreground">{z.label}</span>
                  </div>
                  <span className="text-right text-muted-foreground tabular-nums">{z.range}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-bold">Equipamentos e saúde</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              {athlete.equipment.length === 0 && (
                <span className="text-sm text-muted-foreground">Nenhum equipamento cadastrado.</span>
              )}
              {athlete.equipment.map((item) => (
                <Badge key={item} variant="secondary" className="h-7 px-3 text-xs">
                  {item}
                </Badge>
              ))}
            </div>
            <div className="rounded-lg bg-muted/60 p-3">
              <p className="text-xs text-muted-foreground">Lesões e restrições</p>
              <p className="mt-1 text-sm font-medium whitespace-pre-line">
                {athlete.injuries ?? "Nenhuma registrada"}
              </p>
            </div>
            <p className="text-xs text-muted-foreground">Para registrar dor ou lesão, use “Editar perfil”.</p>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
