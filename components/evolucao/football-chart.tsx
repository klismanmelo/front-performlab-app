"use client"

import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import type { FootballGame } from "@/lib/services/evolution"

const config = {
  distancia: { label: "Distância (km)", color: "var(--chart-2)" },
  sprints: { label: "Sprints", color: "var(--chart-1)" },
  arrancadas: { label: "Arrancadas", color: "var(--chart-3)" },
} satisfies ChartConfig

const gameName = (_: unknown, p?: ReadonlyArray<{ payload?: { name?: string } }>) => p?.[0]?.payload?.name ?? ""

/** Distância e tiros têm escalas diferentes: um gráfico para cada, com os mesmos jogos. */
export function FootballChart({ games }: { games: FootballGame[] }) {
  const maxKm = Math.max(10, ...games.map((g) => Math.ceil(g.distancia ?? 0)))
  const maxSprints = Math.max(30, ...games.map((g) => Math.max(g.sprints ?? 0, g.arrancadas ?? 0)))
  return (
    <div className="flex flex-col gap-4">
      <ChartContainer config={config} className="aspect-auto h-36 w-full">
        <BarChart data={games} margin={{ left: 0, right: 0, top: 8 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="game" tickLine={false} axisLine={false} tickMargin={8} />
          <YAxis tickLine={false} axisLine={false} width={36} domain={[0, maxKm]} />
          <ChartTooltip content={<ChartTooltipContent labelFormatter={gameName} />} />
          <ChartLegend content={<ChartLegendContent />} />
          <Bar dataKey="distancia" fill="var(--color-distancia)" radius={[4, 4, 0, 0]} maxBarSize={40} />
        </BarChart>
      </ChartContainer>
      <ChartContainer config={config} className="aspect-auto h-36 w-full">
        <LineChart data={games} margin={{ left: 0, right: 0, top: 8 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="game" tickLine={false} axisLine={false} tickMargin={8} padding={{ left: 20, right: 20 }} />
          <YAxis tickLine={false} axisLine={false} width={36} domain={[0, maxSprints]} />
          <ChartTooltip content={<ChartTooltipContent labelFormatter={gameName} />} />
          <ChartLegend content={<ChartLegendContent />} />
          <Line
            dataKey="sprints"
            type="monotone"
            stroke="var(--color-sprints)"
            strokeWidth={2.5}
            dot={{ r: 3, fill: "var(--color-sprints)" }}
          />
          <Line
            dataKey="arrancadas"
            type="monotone"
            stroke="var(--color-arrancadas)"
            strokeWidth={2}
            strokeDasharray="4 3"
            dot={{ r: 3, fill: "var(--color-arrancadas)" }}
          />
        </LineChart>
      </ChartContainer>
    </div>
  )
}
