"use client"

import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts"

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

export function FootballChart({ games }: { games: FootballGame[] }) {
  const maxKm = Math.max(10, ...games.map((g) => Math.ceil(g.distancia ?? 0)))
  const maxSprints = Math.max(30, ...games.map((g) => Math.max(g.sprints ?? 0, g.arrancadas ?? 0)))
  return (
    <ChartContainer config={config} className="aspect-auto h-56 w-full">
      <ComposedChart data={games} margin={{ left: 0, right: 0, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="game" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis yAxisId="km" tickLine={false} axisLine={false} width={36} domain={[0, maxKm]} />
        <YAxis yAxisId="sprints" orientation="right" tickLine={false} axisLine={false} width={36} domain={[0, maxSprints]} />
        <ChartTooltip content={<ChartTooltipContent labelFormatter={(_, p) => p?.[0]?.payload?.name ?? ""} />} />
        <ChartLegend content={<ChartLegendContent />} />
        <Bar yAxisId="km" dataKey="distancia" fill="var(--color-distancia)" radius={4} />
        <Line
          yAxisId="sprints"
          dataKey="sprints"
          type="monotone"
          stroke="var(--color-sprints)"
          strokeWidth={2.5}
          dot={{ r: 3, fill: "var(--color-sprints)" }}
        />
        <Line
          yAxisId="sprints"
          dataKey="arrancadas"
          type="monotone"
          stroke="var(--color-arrancadas)"
          strokeWidth={2}
          strokeDasharray="4 3"
          dot={{ r: 3, fill: "var(--color-arrancadas)" }}
        />
      </ComposedChart>
    </ChartContainer>
  )
}
