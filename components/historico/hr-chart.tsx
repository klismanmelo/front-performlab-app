"use client"

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"

import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"

const config = {
  bpm: { label: "FC", color: "var(--chart-1)" },
} satisfies ChartConfig

/** FC minuto a minuto do treino do Apple Watch. Uma série só, sem legenda. */
export function HrChart({ data }: { data: { min: number; bpm: number }[] }) {
  const values = data.map((d) => d.bpm)
  const low = Math.max(40, Math.floor((Math.min(...values) - 10) / 10) * 10)
  const high = Math.ceil((Math.max(...values) + 5) / 10) * 10
  return (
    <ChartContainer config={config} className="aspect-auto h-56 w-full md:h-64">
      <LineChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="min"
          type="number"
          domain={["dataMin", "dataMax"]}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          tickFormatter={(v: number) => `${v} min`}
        />
        <YAxis tickLine={false} axisLine={false} width={36} domain={[low, high]} />
        <ChartTooltip
          cursor={{ strokeDasharray: "3 3" }}
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) => `${payload?.[0]?.payload?.min ?? ""} min`}
              formatter={(value) => `${value} bpm`}
            />
          }
        />
        <Line dataKey="bpm" type="monotone" stroke="var(--color-bpm)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
      </LineChart>
    </ChartContainer>
  )
}
