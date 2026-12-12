"use client"

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { weeklyLoad } from "@/lib/mock-data"

const config = {
  academia: { label: "Academia", color: "var(--chart-1)" },
  futebol: { label: "Futebol / campo", color: "var(--chart-2)" },
} satisfies ChartConfig

export function WeeklyLoadChart() {
  return (
    <ChartContainer config={config} className="aspect-auto h-60 w-full md:h-64">
      <BarChart data={weeklyLoad} margin={{ left: 0, right: 4, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="week" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis tickLine={false} axisLine={false} width={36} ticks={[0, 400, 800, 1200]} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        <ChartLegend verticalAlign="top" content={<ChartLegendContent className="justify-end pb-3" />} />
        <Bar dataKey="academia" stackId="carga" fill="var(--color-academia)" radius={[0, 0, 4, 4]} />
        <Bar dataKey="futebol" stackId="carga" fill="var(--color-futebol)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ChartContainer>
  )
}
