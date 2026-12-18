import { Suspense } from "react"
import Link from "next/link"
import { connection } from "next/server"
import { CheckIcon, PlayIcon, XIcon } from "lucide-react"

import { OriginBadge } from "@/components/historico/origin-badge"
import { PageHeader } from "@/components/app/page-header"
import { WeatherInline } from "@/components/app/weather-badge"
import { WaterGoalIcon } from "@/components/agua/water-goal-icon"
import { InfoHint } from "@/components/app/info-hint"
import { CardLabel, StatCard } from "@/components/app/stat-card"
import { ReadinessShareButton, WorkoutShareButton } from "@/components/compartilhar/share-buttons"
import { ReadinessRing } from "@/components/painel/readiness-ring"
import { SleepCard } from "@/components/painel/sleep-card"
import { WaterCard } from "@/components/painel/water-card"
import { ActiveRecoveryCard } from "@/components/painel/active-recovery-card"
import { WeeklyLoadChart } from "@/components/painel/weekly-load-chart"
import { GameDayButton, GameDayCard } from "@/components/jogo/game-day-card"
import { ResumeWorkoutBanner } from "@/components/treino/resume-workout-banner"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { weeklyLoadInfo } from "@/lib/metric-info"
import { getDashboard, getDashboardStrava, type Dashboard, type DashboardStrava } from "@/lib/services/dashboard"
import { requirePageSession } from "@/lib/services/session"
import { cn } from "@/lib/utils"

export default function PainelPage() {
  return (
    <Suspense fallback={<PainelSkeleton />}>
      <Painel />
    </Suspense>
  )
}

async function Painel() {
  await connection()
  await requirePageSession()
  const {
    header,
    readiness,
    recovery,
    loadRatio,
    weekSessions,
    weekPlan,
    weekWaterDays,
    stats,
    weeklyLoad,
    recentSessions,
    water,
    activeRecovery,
    game,
  } = await getDashboard()
  // O Strava carrega à parte (Suspense), para não segurar o resto do Painel.
  const strava = getDashboardStrava(
    recentSessions.map((s) => s.stravaActivityId).filter((id): id is string => Boolean(id))
  )

  return (
    <>
      <PageHeader
        eyebrow={header.dateLabel}
        title={header.greeting}
        actions={
          <>
            <GameDayButton />
            <Button
              size="lg"
              className="h-11 w-full px-5 text-base font-semibold md:w-auto"
              nativeButton={false}
              render={<Link href="/treino" />}
            >
              <PlayIcon className="fill-current" />
              Iniciar treino
            </Button>
          </>
        }
      />

      <ResumeWorkoutBanner className="mb-3 md:mb-4" />

      {game && <GameDayCard game={game} />}

      <div className="grid gap-3 md:gap-4 lg:grid-cols-[3fr_1fr]">
        <Card>
          <CardContent className="flex h-full items-center gap-5 lg:gap-8 lg:px-8">
            <ReadinessRing score={readiness.score} className="lg:size-40!" numberClassName="lg:text-5xl" />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-1">
                <p className="text-[11px] font-medium tracking-[0.12em] text-muted-foreground uppercase lg:text-xs">
                  Prontidão de hoje
                </p>
                <InfoHint info={readiness.info} className="-mr-1.5" />
              </div>
              <p className="mt-1 font-heading text-xl font-bold leading-tight md:text-2xl lg:text-4xl">
                {readiness.headline}
              </p>
              {readiness.reasons.length > 0 && (
                <ul className="mt-1.5 flex flex-col gap-0.5 text-sm lg:mt-3 lg:gap-1 lg:text-base" aria-label="Motivos do veredito">
                  {readiness.reasons.slice(0, 3).map((r) => (
                    <li key={r.key} className={cn(r.level === "rest" ? "text-destructive" : "text-amber-400")}>
                      {r.text}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-1.5 text-sm text-muted-foreground lg:mt-3 lg:text-base">
                {readiness.details.join(" · ")}
              </p>
              {readiness.score !== null && (
                <p className="mt-1 text-xs text-muted-foreground lg:text-sm">
                  Confiança {readiness.confidence.level === "high" ? "alta" : readiness.confidence.level === "medium" ? "média" : "baixa"}
                  {" · "}
                  {readiness.confidence.used.length} de 5 sinais
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                {readiness.needsCheckIn && (
                  <Button variant="link" className="h-auto p-0" nativeButton={false} render={<Link href="/atleta" />}>
                    Fazer check-in
                  </Button>
                )}
                {readiness.score !== null && (
                  <ReadinessShareButton
                    data={{
                      score: readiness.score,
                      headline: readiness.headline,
                      sleepMinutes: recovery.lastNight?.label === "Última noite" ? recovery.lastNight.sleepMinutes : null,
                      restingHr: recovery.today.rhr,
                      hrv: recovery.today.hrv,
                    }}
                  />
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Celular: lado a lado. Desktop: uma embaixo da outra, ao lado da prontidão. */}
        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-1 lg:grid-rows-2">
          <Card size="sm">
            <CardContent className="flex flex-col gap-1">
              <CardLabel info={loadRatio.info}>Carga aguda : crônica</CardLabel>
              <p className="font-heading text-3xl font-bold tabular-nums md:text-4xl">{loadRatio.value}</p>
              <p
                className={cn(
                  "text-xs md:text-sm",
                  loadRatio.tone === "success" && "text-success",
                  loadRatio.tone === "warning" && "text-amber-400",
                  loadRatio.tone === "muted" && "text-muted-foreground"
                )}
              >
                {loadRatio.zone}
              </p>
            </CardContent>
          </Card>
          <Card size="sm">
            <CardContent className="flex flex-col gap-2">
              <CardLabel info={weekSessions.info}>Sessões na semana</CardLabel>
              <p className="font-heading text-3xl font-bold tabular-nums md:text-4xl">
                {weekSessions.done}
                <span className="text-lg font-medium text-muted-foreground"> / {weekSessions.planned}</span>
              </p>
              <Progress
                value={weekSessions.planned ? (weekSessions.done / weekSessions.planned) * 100 : 0}
                aria-label="Sessões feitas na semana"
                className="[&_[data-slot=progress-track]]:h-1.5"
              />
            </CardContent>
          </Card>
        </div>
      </div>

      <SleepCard recovery={recovery} />

      <WaterCard water={water} />

      <ActiveRecoveryCard data={activeRecovery} today={water.date} />

      <div className="mt-3 grid grid-cols-2 gap-3 md:mt-4 md:gap-4 lg:grid-cols-4">
        {stats.map((stat) => (
          <StatCard key={stat.label} {...stat} />
        ))}
      </div>

      <Suspense fallback={<StravaStatsSkeleton />}>
        <StravaStats strava={strava} />
      </Suspense>

      <div className="mt-3 grid gap-3 md:mt-4 md:gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-1 text-lg font-bold">
              Carga semanal
              <InfoHint info={weeklyLoadInfo} />
            </CardTitle>
            <CardDescription>Últimas 8 semanas</CardDescription>
          </CardHeader>
          <CardContent>
            <WeeklyLoadChart data={weeklyLoad} />
            <p className="mt-2 text-xs text-muted-foreground">
              Carga = duração (min) × esforço percebido (RPE 1–10). Nos treinos do Apple Watch sem registro no app, o RPE é estimado pela FC média.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-bold">Esta semana</CardTitle>
            {weekWaterDays > 0 && (
              <CardAction>
                <span
                  className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums"
                  title="Dias com a meta de água batida"
                >
                  <WaterGoalIcon decorative className="size-3.5" />
                  {weekWaterDays} {weekWaterDays === 1 ? "dia" : "dias"}
                  <span className="sr-only"> com a meta de água batida nesta semana</span>
                </span>
              </CardAction>
            )}
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-1.5">
              {weekPlan.map((d) => (
                <li
                  key={d.key}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm",
                    d.missed && "bg-destructive/10",
                    d.done && "bg-muted/50",
                    d.today && "ring-1 ring-primary"
                  )}
                >
                  <span
                    className={cn(
                      "w-8 shrink-0 text-muted-foreground",
                      d.today && "font-semibold text-primary"
                    )}
                  >
                    {d.day}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className={cn("line-clamp-2", !d.done && !d.today && "text-muted-foreground", d.today && "font-semibold")}>
                      {d.title}
                    </span>
                    {d.replaced && (
                      <span className="truncate text-xs text-muted-foreground">
                        no lugar de <span className="line-through decoration-muted-foreground/60">{d.replaced}</span>
                      </span>
                    )}
                  </span>
                  {d.waterReached && <WaterGoalIcon className="size-4" />}
                  {d.done && <CheckIcon className="size-4 text-primary" />}
                  {d.missed && <XIcon className="size-4 text-destructive" aria-label="Não feito" />}
                  {d.today && <span className="text-xs text-primary">Hoje</span>}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Suspense fallback={<RecentSessions sessions={recentSessions} lines={{}} />}>
        <RecentSessionsWithStrava sessions={recentSessions} strava={strava} />
      </Suspense>
    </>
  )
}

async function StravaStats({ strava }: { strava: Promise<DashboardStrava> }) {
  const result = await strava
  if (result.status === "disconnected") {
    return (
      <p className="mt-3 rounded-xl border border-dashed p-3 text-sm text-muted-foreground md:mt-4">
        Conecte o Strava na tela{" "}
        <Link href="/atleta" className="font-medium text-foreground underline underline-offset-4">
          Atleta
        </Link>{" "}
        para ver FC, esforço relativo e os números do futebol aqui.
      </p>
    )
  }
  if (result.status === "error") {
    return (
      <p className="mt-3 rounded-xl border border-dashed p-3 text-sm text-muted-foreground md:mt-4">
        Não deu para ler o Strava agora: {result.message}
      </p>
    )
  }
  return (
    <section aria-label="Atividades, últimos 7 dias" className="mt-3 md:mt-4">
      <h2 className="mb-2 text-[11px] font-medium tracking-[0.12em] text-muted-foreground uppercase">
        Atividades · últimos 7 dias
      </h2>
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {result.data.stats.map((stat) => (
          <StatCard key={stat.label} {...stat} />
        ))}
      </div>
    </section>
  )
}

function StravaStatsSkeleton() {
  return (
    <div className="mt-3 grid grid-cols-2 gap-3 md:mt-4 md:gap-4 lg:grid-cols-4" aria-busy="true" aria-label="Carregando Strava">
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-28" />
      ))}
    </div>
  )
}

async function RecentSessionsWithStrava({
  sessions,
  strava,
}: {
  sessions: Dashboard["recentSessions"]
  strava: Promise<DashboardStrava>
}) {
  const result = await strava
  return <RecentSessions sessions={sessions} lines={result.status === "ok" ? result.data.lines : {}} />
}

function RecentSessions({
  sessions: recentSessions,
  lines,
}: {
  sessions: Dashboard["recentSessions"]
  lines: Record<string, string>
}) {
  const line = (s: Dashboard["recentSessions"][number]) => (s.stravaActivityId ? lines[s.stravaActivityId] : undefined)
  // Sem atividade do Strava ligada, os números vêm do treino do Apple Watch que é a mesma sessão.
  const watch = (s: Dashboard["recentSessions"][number]) => (line(s) ? null : s.watch)
  return (
    <Card className="mt-3 md:mt-4">
      <CardHeader>
        <CardTitle className="text-lg font-bold">Últimas sessões</CardTitle>
        <CardAction>
          <Button variant="link" className="h-auto p-0" nativeButton={false} render={<Link href="/historico" />}>
            Ver histórico
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {recentSessions.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Nenhum treino registrado ainda. Use “Iniciar treino” para registrar o primeiro.
          </p>
        )}
        {/* Mobile: lista */}
        <ul className="flex flex-col divide-y md:hidden">
          {recentSessions.map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <span
                className={cn(
                  "h-10 w-1 shrink-0 rounded-full",
                  s.kind === "FOOTBALL" ? "bg-football" : "bg-primary"
                )}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Link href={s.href} className="truncate text-sm font-medium hover:underline">
                    {s.title}
                  </Link>
                  <OriginBadge origin={s.origin} />
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {s.date} · {s.durationMin ?? "—"} min · RPE {s.rpeEstimated ? "~" : ""}
                  {s.rpe ?? "—"}
                </p>
                {s.origin !== "WATCH" && <p className="truncate text-xs text-muted-foreground">{s.highlight}</p>}
                {line(s) && <p className="truncate text-xs text-strava">{line(s)}</p>}
                {watch(s) && <p className="truncate text-xs text-muted-foreground">{watch(s)}</p>}
                {s.weather && <WeatherInline weather={s.weather} className="text-xs" />}
              </div>
              <WorkoutShareButton sessionId={s.id} className="-mr-1.5 text-muted-foreground" />
            </li>
          ))}
        </ul>

        {/* Desktop: tabela */}
        <Table className="hidden md:table">
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Sessão</TableHead>
              <TableHead>Duração</TableHead>
              <TableHead>RPE</TableHead>
              <TableHead>Destaque</TableHead>
              <TableHead className="w-10">
                <span className="sr-only">Compartilhar</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recentSessions.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="text-muted-foreground">{s.date}</TableCell>
                <TableCell className="font-medium">
                  <Link href={s.href} className="hover:underline">
                    {s.title}
                  </Link>
                  <OriginBadge origin={s.origin} className="mt-1 flex" />
                </TableCell>
                <TableCell>{s.durationMin ?? "—"} min</TableCell>
                <TableCell title={s.rpeEstimated ? "Estimado pela FC do Apple Watch" : undefined}>
                  {s.rpeEstimated ? "~" : ""}
                  {s.rpe ?? "—"}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {s.origin !== "WATCH" && s.highlight}
                  {line(s) && <span className="block text-xs text-strava">{line(s)}</span>}
                  {watch(s) && <span className="block text-xs">{watch(s)}</span>}
                  {s.weather && <WeatherInline weather={s.weather} className="flex text-xs" />}
                </TableCell>
                <TableCell>
                  <WorkoutShareButton sessionId={s.id} className="text-muted-foreground" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

function PainelSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Carregando painel">
      <Skeleton className="h-12 w-2/3" />
      <div className="grid gap-3 md:gap-4 lg:grid-cols-[3fr_1fr]">
        <Skeleton className="h-36 lg:h-64" />
        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-1">
          <Skeleton className="h-36 lg:h-auto" />
          <Skeleton className="h-36 lg:h-auto" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <Skeleton className="h-80" />
    </div>
  )
}
