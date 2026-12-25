"use client"

import { Suspense, use, useState } from "react"
import { CircleDotIcon, DropletIcon, DumbbellIcon, HeartPulseIcon, MoonIcon, RulerIcon, TrophyIcon } from "lucide-react"

import { EmptyState } from "@/components/app/empty-state"
import { Notice } from "@/components/app/notice"
import { PageHeader } from "@/components/app/page-header"
import { InfoHint } from "@/components/app/info-hint"
import { StatCard } from "@/components/app/stat-card"
import { Badge } from "@/components/ui/badge"
import { ButtonLink } from "@/components/ui/button-link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Skeleton } from "@/components/ui/skeleton"
import { formatNumber } from "@/lib/format"
import {
  footballGamesInfo,
  gameDistanceInfo,
  hrvChartInfo,
  maxSpeedInfo,
  personalRecordsInfo,
  rhrChartInfo,
  shapeInfo,
  sleepChartInfo,
  strengthInfo,
  waterChartInfo,
  type MetricInfo,
} from "@/lib/metric-info"
import { evolutionPeriods, periodWeeks, type EvolutionPeriod } from "@/lib/mock-data"
import type { Evolution, FootballGame, StravaEvolution } from "@/lib/services/evolution"
import type { StatCardData } from "@/lib/types"
import { FootballChart } from "./football-chart"
import { DailyTrendChart, SleepChart, WaterChart } from "./health-charts"
import { StrengthChart } from "./strength-chart"

export function EvolutionDashboard({
  data: { lifts, strengthSeries, personalRecords, bodyMeasurements, measurementTrend, frequencyKpis, health },
  strava,
}: {
  data: Evolution
  strava: Promise<StravaEvolution>
}) {
  const [period, setPeriod] = useState<EvolutionPeriod>("12s")
  const hasStrength = lifts.length > 0

  return (
    <>
      <PageHeader
        eyebrow="Seu histórico"
        title="Evolução"
        actions={
          <ToggleGroup
            variant="segmented"
            value={[period]}
            onValueChange={(v) => v[0] && setPeriod(v[0] as EvolutionPeriod)}
            spacing={1}
            className="md:w-auto"
            aria-label="Período"
          >
            {evolutionPeriods.map((p) => (
              <ToggleGroupItem
                key={p.value}
                value={p.value}
                className="px-3"
              >
                {p.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        }
      />

      <div className="grid gap-3 md:gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader>
            <InfoTitle info={strengthInfo}>Força · 1RM estimado (kg)</InfoTitle>
          </CardHeader>
          <CardContent>
            {hasStrength ? (
              <StrengthChart lifts={lifts} data={strengthSeries.slice(-periodWeeks[period])} />
            ) : (
              <EmptyState
                icon={DumbbellIcon}
                title="Sua força começa a aparecer no primeiro treino"
                action={
                  <ButtonLink href="/treino" variant="outline">
                    Registrar treino
                  </ButtonLink>
                }
              >
                Anote carga e repetições de cada série.
              </EmptyState>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <InfoTitle info={personalRecordsInfo}>Recordes pessoais</InfoTitle>
          </CardHeader>
          <CardContent>
            {personalRecords.length === 0 && (
              <EmptyState icon={TrophyIcon} title="Nenhum recorde ainda">
                Sua melhor marca em cada exercício fica guardada aqui.
              </EmptyState>
            )}
            <dl className="flex flex-col divide-y">
              {personalRecords.map((pr) => (
                <div key={pr.label} className="flex items-center justify-between py-3 text-sm first:pt-0 last:pb-0">
                  <dt className="text-muted-foreground">{pr.label}</dt>
                  <dd className="font-semibold tabular-nums">{pr.value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>

      <div className="mt-3 grid gap-3 md:mt-4 md:gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <InfoTitle info={shapeInfo}>Shape · medidas (cm)</InfoTitle>
            <CardDescription>Medidas a cada 2 semanas · peso em jejum semanal</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {bodyMeasurements.length === 0 ? (
              <EmptyState
                icon={RulerIcon}
                title="Nenhuma medida ainda"
                action={
                  <ButtonLink href="/atleta" variant="outline">
                    Registrar medidas
                  </ButtonLink>
                }
              />
            ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead className="text-right">Peso (kg)</TableHead>
                  <TableHead className="text-right">Braço</TableHead>
                  <TableHead className="text-right">Peitoral</TableHead>
                  <TableHead className="text-right">Cintura</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bodyMeasurements.map((m) => (
                  <TableRow key={m.date}>
                    <TableCell className="font-medium">{m.date}</TableCell>
                    <TableCell className="text-right tabular-nums">{m.weight}</TableCell>
                    <TableCell className="text-right tabular-nums">{m.arm}</TableCell>
                    <TableCell className="text-right tabular-nums">{m.chest}</TableCell>
                    <TableCell className="text-right tabular-nums">{m.waist}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            )}
            <p className="rounded-lg bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">
              {measurementTrend}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <InfoTitle info={footballGamesInfo}>Futebol · por jogo</InfoTitle>
            <CardDescription>Distância (km), sprints e arrancadas de cada jogo no Strava</CardDescription>
            <StravaBadge />
          </CardHeader>
          <CardContent>
            <Suspense fallback={<Skeleton className="h-56" />}>
              <FootballSection strava={strava} weeks={periodWeeks[period]} />
            </Suspense>
          </CardContent>
        </Card>
      </div>

      <HealthSection health={health} days={periodWeeks[period] * 7} />

      <div className="mt-3 grid grid-cols-2 gap-3 md:mt-4 md:gap-4 lg:grid-cols-4">
        <Suspense
          fallback={Array.from({ length: 2 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        >
          <FootballKpis strava={strava} weeks={periodWeeks[period]} />
        </Suspense>
        {frequencyKpis.map((kpi) => (
          <StatCard key={kpi.label} {...kpi} />
        ))}
      </div>
    </>
  )
}

function HealthSection({ health, days }: { health: Evolution["health"]; days: number }) {
  const data = health.series.slice(-days)
  const nights = data.filter((d) => d.sleep !== null)
  const avgSleep = nights.length ? nights.reduce((a, d) => a + d.sleep!, 0) / nights.length : null
  const effs = nights.filter((d) => d.efficiency !== null)
  const avgEff = effs.length ? effs.reduce((a, d) => a + d.efficiency!, 0) / effs.length : null
  const poor = nights.filter((d) => d.sleep! < 6 || (d.efficiency !== null && d.efficiency < 85)).length
  const h = (n: number) => `${Math.floor(n)}h${String(Math.round((n % 1) * 60)).padStart(2, "0")}`

  return (
    <div className="mt-3 grid gap-3 md:mt-4 md:gap-4 lg:grid-cols-[1.6fr_1fr]">
      <Card>
        <CardHeader>
          <InfoTitle info={sleepChartInfo(avgSleep, poor)}>Sono · horas por noite</InfoTitle>
          <CardDescription>
            {avgSleep === null
              ? "Estágios do sono e média de 7 dias"
              : `Média ${h(avgSleep)}${avgEff !== null ? ` · eficiência ${formatNumber(avgEff, 0)}%` : ""} · ${poor} ${poor === 1 ? "noite ruim" : "noites ruins"} (< 6h ou < 85%)`}
          </CardDescription>
          <HealthBadge />
        </CardHeader>
        <CardContent>
          {nights.length ? (
            <SleepChart data={data} />
          ) : (
            <EmptyState
              icon={MoonIcon}
              title={health.hasData ? "Nenhuma noite neste período" : "Nenhuma noite registrada"}
              action={
                !health.hasData && (
                  <ButtonLink href="/atleta" variant="outline">
                    Conectar o app Saúde
                  </ButtonLink>
                )
              }
            >
              {health.hasData ? "Escolha um período maior no topo da tela." : "O sono vem do Apple Watch, pelo app do iPhone."}
            </EmptyState>
          )}
        </CardContent>
      </Card>
      <div className="grid gap-3 md:gap-4">
        <Card>
          <CardHeader>
            <InfoTitle info={hrvChartInfo}>VFC (SDNN)</InfoTitle>
            <CardDescription>Mais alta = mais recuperado</CardDescription>
            <HealthBadge />
          </CardHeader>
          <CardContent>
            {data.some((d) => d.hrv !== null) ? (
              <DailyTrendChart data={data} valueKey="hrv" avgKey="hrv7" label="VFC" unit="ms" color="var(--recovery)" />
            ) : (
              <EmptyState icon={HeartPulseIcon} title="Sem VFC neste período" />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <InfoTitle info={rhrChartInfo}>FC de repouso</InfoTitle>
            <CardDescription>Subindo = cansaço acumulado</CardDescription>
            <HealthBadge />
          </CardHeader>
          <CardContent>
            {data.some((d) => d.rhr !== null) ? (
              <DailyTrendChart data={data} valueKey="rhr" avgKey="rhr7" label="FC repouso" unit="bpm" color="var(--recovery)" />
            ) : (
              <EmptyState icon={HeartPulseIcon} title="Sem FC de repouso neste período" />
            )}
          </CardContent>
        </Card>
      </div>
      <WaterSection data={data} goal={health.waterGoalL} />
    </div>
  )
}

function WaterSection({ data, goal }: { data: Evolution["health"]["series"]; goal: number }) {
  const days = data.filter((d) => d.water !== null)
  const avg = days.length ? days.reduce((a, d) => a + d.water!, 0) / days.length : null
  const onGoal = days.filter((d) => d.water! >= goal).length
  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <InfoTitle info={waterChartInfo(avg, goal, onGoal, days.length)}>Água · litros por dia</InfoTitle>
        <CardDescription>
          {avg === null
            ? `Meta-base ${formatNumber(goal, 1)} L por dia`
            : `Média ${formatNumber(avg, 1)} L · meta (${formatNumber(goal, 1)} L) batida em ${onGoal} de ${days.length} ${days.length === 1 ? "dia" : "dias"} com registro`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {days.length ? (
          <WaterChart data={data} goal={goal} />
        ) : (
          <EmptyState icon={DropletIcon} title="Nenhuma água registrada neste período">
            Use o botão de água, no topo ou no menu, ou o app Saúde.
          </EmptyState>
        )}
      </CardContent>
    </Card>
  )
}

/** Título do card com o "ⓘ" que explica o que ele mostra. */
function InfoTitle({ info, children }: { info: MetricInfo; children: React.ReactNode }) {
  return (
    <CardTitle className="flex items-center gap-1">
      {children}
      <InfoHint info={info} />
    </CardTitle>
  )
}

function HealthBadge() {
  return (
    <Badge variant="outline" className="col-start-2 row-start-1 self-start justify-self-end">
      Apple Health
    </Badge>
  )
}

/** Marca os números que vêm do Strava (cache de até 7 dias). */
function StravaBadge() {
  return (
    <Badge variant="strava" className="col-start-2 row-start-1 self-start justify-self-end">
      Strava
    </Badge>
  )
}

/** Jogos dentro do período escolhido (últimas `weeks` semanas). */
function gamesInPeriod(games: FootballGame[], weeks: number) {
  const from = new Date(Date.now() - weeks * 7 * 86400000).toISOString().slice(0, 10)
  return games.filter((g) => g.key >= from)
}

function FootballSection({ strava, weeks }: { strava: Promise<StravaEvolution>; weeks: number }) {
  const result = use(strava)
  if (result.status === "disconnected") {
    return (
      <EmptyState
        icon={CircleDotIcon}
        title="Distância e sprints de cada jogo"
        action={
          <ButtonLink href="/atleta" variant="outline">
            Conectar o Strava
          </ButtonLink>
        }
      >
        Esses números vêm do Strava.
      </EmptyState>
    )
  }
  if (result.status === "error") return <Notice tone="warning">Não deu para ler o Strava agora. {result.message}</Notice>
  const games = gamesInPeriod(result.data, weeks)
  if (!games.length) return <EmptyState icon={CircleDotIcon} title="Nenhum jogo de futebol neste período" />
  return <FootballChart games={games} />
}

function FootballKpis({ strava, weeks }: { strava: Promise<StravaEvolution>; weeks: number }) {
  const result = use(strava)
  const games = result.status === "ok" ? gamesInPeriod(result.data, weeks) : []
  const withKm = games.filter((g) => g.distancia !== null)
  const withSprints = games.filter((g) => g.sprints !== null)
  const avgKm = withKm.length ? withKm.reduce((a, g) => a + g.distancia!, 0) / withKm.length : null
  const avgSprints = withSprints.length ? withSprints.reduce((a, g) => a + g.sprints!, 0) / withSprints.length : null
  const avgAccel = withSprints.length ? withSprints.reduce((a, g) => a + (g.arrancadas ?? 0), 0) / withSprints.length : null
  const poorGps = games.filter((g) => g.gpsOk === false).length
  const top = games.reduce<FootballGame | null>(
    (best, g) => (g.maxSpeedKmh !== null && (!best || g.maxSpeedKmh > (best.maxSpeedKmh ?? 0)) ? g : best),
    null
  )
  const empty = result.status === "ok" ? "Sem jogos no período" : "Conecte o Strava"
  const kpis: StatCardData[] = [
    {
      label: "Distância por jogo",
      value: avgKm === null ? "—" : formatNumber(avgKm, 1),
      unit: avgKm === null ? undefined : "km",
      hint: avgKm === null ? empty : `${games.length} ${games.length === 1 ? "jogo" : "jogos"} · ${avgSprints === null ? "—" : formatNumber(avgSprints, 0)} sprints/jogo`,
      info: gameDistanceInfo(avgKm, games.length, avgSprints, avgAccel, poorGps),
    },
    {
      label: "Velocidade máxima",
      value: top?.maxSpeedKmh ? formatNumber(top.maxSpeedKmh, 1) : "—",
      unit: top?.maxSpeedKmh ? "km/h" : undefined,
      hint: top ? `Em ${top.game}` : empty,
      info: maxSpeedInfo(top?.maxSpeedKmh ?? null, top?.game ?? null),
    },
  ]
  return kpis.map((kpi) => <StatCard key={kpi.label} {...kpi} />)
}
