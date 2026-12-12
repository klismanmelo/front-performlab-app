"use client"

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

export type Lift = { key: string; label: string; color: string }

export function StrengthChart({
  lifts,
  data,
}: {
  lifts: Lift[]
  data: Record<string, string | number | null>[]
}) {
  const config = Object.fromEntries(
    lifts.map((l) => [l.key, { label: l.label, color: l.color }])
  ) satisfies ChartConfig

  return (
    <ChartContainer config={config} className="aspect-auto h-60 w-full md:h-64">
      <LineChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="week" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
        <YAxis tickLine={false} axisLine={false} width={36} domain={["dataMin - 5", "dataMax + 5"]} allowDecimals={false} />
        <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
        <ChartLegend verticalAlign="top" content={<ChartLegendContent className="justify-end pb-3" />} />
        {lifts.map((l) => (
          <Line
            key={l.key}
            dataKey={l.key}
            type="monotone"
            stroke={`var(--color-${l.key})`}
            strokeWidth={2.5}
            dot={{ r: 2.5 }}
            activeDot={{ r: 4 }}
            connectNulls
          />
        ))}
      </LineChart>
    </ChartContainer>
  )
}
