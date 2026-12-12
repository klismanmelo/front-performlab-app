"use client"

import { useState } from "react"

import { PageHeader } from "@/components/app/page-header"
import { StatCard } from "@/components/app/stat-card"
import { Badge } from "@/components/ui/badge"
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
import { evolutionPeriods, periodWeeks, stravaKpis, type EvolutionPeriod } from "@/lib/mock-data"
import type { Evolution } from "@/lib/services/evolution"
import { FootballChart } from "./football-chart"
import { StrengthChart } from "./strength-chart"

export function EvolutionDashboard({
  data: { lifts, strengthSeries, personalRecords, bodyMeasurements, measurementTrend, frequencyKpis },
}: {
  data: Evolution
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
            value={[period]}
            onValueChange={(v) => v[0] && setPeriod(v[0] as EvolutionPeriod)}
            spacing={1}
            className="w-full rounded-xl border bg-card p-1 md:w-auto"
            aria-label="Período"
          >
            {evolutionPeriods.map((p) => (
              <ToggleGroupItem
                key={p.value}
                value={p.value}
                className="h-9 flex-1 px-3 data-pressed:bg-primary data-pressed:font-semibold data-pressed:text-primary-foreground md:flex-none"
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
            <CardTitle className="text-lg font-bold">Força · 1RM estimado (kg)</CardTitle>
          </CardHeader>
          <CardContent>
            {hasStrength ? (
              <StrengthChart lifts={lifts} data={strengthSeries.slice(-periodWeeks[period])} />
            ) : (
              <EmptyText>Registre séries com reps e carga para ver a evolução da força.</EmptyText>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-bold">Recordes pessoais</CardTitle>
          </CardHeader>
          <CardContent>
            {personalRecords.length === 0 && <EmptyText>Seus recordes aparecem aqui.</EmptyText>}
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
            <CardTitle className="text-lg font-bold">Shape · medidas (cm)</CardTitle>
            <CardDescription>Medidas a cada 2 semanas · peso em jejum semanal</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {bodyMeasurements.length === 0 ? (
              <EmptyText>Nenhuma medida ainda. Registre na aba Atleta.</EmptyText>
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
            <CardTitle className="text-lg font-bold">Futebol · por jogo</CardTitle>
            <CardDescription>Distância (km) e número de sprints</CardDescription>
            <StravaBadge />
          </CardHeader>
          <CardContent>
            <FootballChart />
          </CardContent>
        </Card>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 md:mt-4 md:gap-4 lg:grid-cols-4">
        {stravaKpis.map((kpi) => (
          <StatCard key={kpi.label} {...kpi} hint={`${kpi.hint} · exemplo`} className="border-dashed opacity-80" />
        ))}
        {frequencyKpis.map((kpi) => (
          <StatCard key={kpi.label} {...kpi} />
        ))}
      </div>
    </>
  )
}

function EmptyText({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-sm text-muted-foreground">{children}</p>
}

/** Marca o que ainda é exemplo: esses dados virão do Strava/Apple Watch. */
function StravaBadge() {
  return (
    <Badge variant="outline" className="col-start-2 row-start-1 self-start justify-self-end border-dashed text-muted-foreground">
      Exemplo · Strava
    </Badge>
  )
}
