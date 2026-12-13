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

const config = {
  academia: { label: "Academia", color: "var(--chart-1)" },
  futebol: { label: "Futebol / campo", color: "var(--chart-2)" },
  outros: { label: "Corrida e outros", color: "var(--chart-3)" },
} satisfies ChartConfig

export function WeeklyLoadChart({
  data,
}: {
  data: { week: string; academia: number; futebol: number; outros: number }[]
}) {
  return (
    <ChartContainer config={config} className="aspect-auto h-60 w-full md:h-64">
      <BarChart data={data} margin={{ left: 0, right: 4, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="week" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis tickLine={false} axisLine={false} width={36} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        <ChartLegend verticalAlign="top" content={<ChartLegendContent className="justify-end pb-3" />} />
        <Bar dataKey="academia" stackId="carga" fill="var(--color-academia)" radius={[0, 0, 4, 4]} />
        <Bar dataKey="futebol" stackId="carga" fill="var(--color-futebol)" />
        <Bar dataKey="outros" stackId="carga" fill="var(--color-outros)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ChartContainer>
  )
}
