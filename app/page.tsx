import Link from "next/link"
import { CheckIcon, ChevronRightIcon, PlayIcon } from "lucide-react"

import { PageHeader } from "@/components/app/page-header"
import { StatCard } from "@/components/app/stat-card"
import { ReadinessRing } from "@/components/painel/readiness-ring"
import { WeeklyLoadChart } from "@/components/painel/weekly-load-chart"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  dashboardStats,
  loadRatio,
  readiness,
  recentSessions,
  today,
  weekPlan,
  weekSessions,
} from "@/lib/mock-data"
import { cn } from "@/lib/utils"

export default function PainelPage() {
  return (
    <>
      <PageHeader
        eyebrow={`${today.dateLabel} · ${today.weekLabel}`}
        title={today.greeting}
        actions={
          <>
            <Badge variant="outline" className="hidden border-dashed text-muted-foreground md:inline-flex">
              Dados ilustrativos
            </Badge>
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

      <div className="grid gap-3 md:gap-4 lg:grid-cols-[2fr_1fr_1fr]">
        <Card className="lg:row-span-1">
          <CardContent className="flex items-center gap-5">
            <ReadinessRing score={readiness.score} />
            <div className="min-w-0">
              <p className="text-[11px] font-medium tracking-[0.12em] text-muted-foreground uppercase">
                Prontidão de hoje
              </p>
              <p className="mt-1 font-heading text-xl font-bold leading-tight md:text-2xl">
                {readiness.headline}
              </p>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {readiness.details.join(" · ")}
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:contents">
          <Card size="sm">
            <CardContent className="flex flex-col gap-1">
              <p className="text-xs text-muted-foreground md:text-sm">Carga aguda : crônica</p>
              <p className="font-heading text-3xl font-bold tabular-nums md:text-4xl">{loadRatio.value}</p>
              <p className="text-xs text-success md:text-sm">{loadRatio.zone}</p>
            </CardContent>
          </Card>
          <Card size="sm">
            <CardContent className="flex flex-col gap-2">
              <p className="text-xs text-muted-foreground md:text-sm">Sessões na semana</p>
              <p className="font-heading text-3xl font-bold tabular-nums md:text-4xl">
                {weekSessions.done}
                <span className="text-lg font-medium text-muted-foreground"> / {weekSessions.planned}</span>
              </p>
              <Progress
                value={(weekSessions.done / weekSessions.planned) * 100}
                aria-label="Sessões feitas na semana"
                className="[&_[data-slot=progress-track]]:h-1.5"
              />
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 md:mt-4 md:gap-4 lg:grid-cols-4">
        {dashboardStats.map((stat) => (
          <StatCard key={stat.label} {...stat} />
        ))}
      </div>

      <div className="mt-3 grid gap-3 md:mt-4 md:gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-bold">Carga semanal</CardTitle>
            <CardDescription>Últimas 8 semanas</CardDescription>
          </CardHeader>
          <CardContent>
            <WeeklyLoadChart />
            <p className="mt-2 text-xs text-muted-foreground">
              Carga = duração (min) × esforço percebido (RPE 1–10).
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-bold">Esta semana</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-1.5">
              {weekPlan.map((d) => (
                <li
                  key={d.day}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm",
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
                  <span className={cn("flex-1 truncate", !d.done && !d.today && "text-muted-foreground", d.today && "font-semibold")}>
                    {d.title}
                  </span>
                  {d.done && <CheckIcon className="size-4 text-primary" />}
                  {d.today && <span className="text-xs text-primary">Hoje</span>}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-3 md:mt-4">
        <CardHeader>
          <CardTitle className="text-lg font-bold">Últimas sessões</CardTitle>
          <CardAction>
            <Button variant="link" className="h-auto p-0" nativeButton={false} render={<Link href="/evolucao" />}>
              Ver histórico
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          {/* Mobile: lista */}
          <ul className="flex flex-col divide-y md:hidden">
            {recentSessions.map((s) => (
              <li key={s.date} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <span
                  className={cn(
                    "h-10 w-1 shrink-0 rounded-full",
                    s.kind === "academia" ? "bg-primary" : "bg-football"
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{s.title}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {s.date} · {s.durationMin} min · RPE {s.rpe}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{s.highlight}</p>
                </div>
                <ChevronRightIcon className="size-4 text-muted-foreground" />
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
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentSessions.map((s) => (
                <TableRow key={s.date}>
                  <TableCell className="text-muted-foreground">{s.date}</TableCell>
                  <TableCell className="font-medium">{s.title}</TableCell>
                  <TableCell>{s.durationMin} min</TableCell>
                  <TableCell>{s.rpe}</TableCell>
                  <TableCell className="text-muted-foreground">{s.highlight}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  )
}
