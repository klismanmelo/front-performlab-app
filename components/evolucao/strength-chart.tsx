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
import { strengthSeries } from "@/lib/mock-data"

const config = {
  agachamento: { label: "Agachamento", color: "var(--chart-1)" },
  supino: { label: "Supino reto", color: "var(--chart-2)" },
  terra: { label: "Terra romeno", color: "var(--chart-3)" },
} satisfies ChartConfig

export function StrengthChart({ weeks }: { weeks: number }) {
  const data = strengthSeries.slice(-weeks)
  return (
    <ChartContainer config={config} className="aspect-auto h-60 w-full md:h-64">
      <LineChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="week" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
        <YAxis tickLine={false} axisLine={false} width={36} domain={[70, 130]} ticks={[70, 90, 110, 130]} />
        <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
        <ChartLegend verticalAlign="top" content={<ChartLegendContent className="justify-end pb-3" />} />
        {(Object.keys(config) as (keyof typeof config)[]).map((key) => (
          <Line
            key={key}
            dataKey={key}
            type="monotone"
            stroke={`var(--color-${key})`}
            strokeWidth={2.5}
            dot={false}
            activeDot={{ r: 4 }}
          />
        ))}
      </LineChart>
    </ChartContainer>
  )
}
