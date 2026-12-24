"use client"

import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts"

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import type { HealthPoint } from "@/lib/services/evolution"

const sleepConfig = {
  deep: { label: "Profundo", color: "var(--sleep-deep)" },
  core: { label: "Leve", color: "var(--sleep-light)" },
  rem: { label: "REM", color: "var(--sleep-rem)" },
  other: { label: "Sem estágio", color: "var(--muted-foreground)" },
  sleep7: { label: "Média 7 dias", color: "var(--primary)" },
} satisfies ChartConfig

const hours = (v: unknown) => {
  const n = Number(v)
  const h = Math.floor(n)
  const m = Math.round((n - h) * 60)
  return `${h}h${String(m).padStart(2, "0")}`
}

/** Sono por noite (estágios empilhados, em horas) e média móvel de 7 dias. */
export function SleepChart({ data }: { data: HealthPoint[] }) {
  const hasStages = data.some((d) => d.deep !== null || d.rem !== null)
  const hasOther = data.some((d) => (d.other ?? 0) > 0)
  return (
    <ChartContainer config={sleepConfig} className="aspect-auto h-60 w-full">
      <ComposedChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} minTickGap={20} />
        <YAxis tickLine={false} axisLine={false} width={32} domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(value, name, item) => (
                <div className="flex w-full items-center justify-between gap-3">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <span className="size-2 rounded-[2px]" style={{ background: item.color }} />
                    {sleepConfig[name as keyof typeof sleepConfig]?.label ?? name}
                  </span>
                  <span className="font-medium tabular-nums">{hours(value)}</span>
                </div>
              )}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        {hasStages && <Bar dataKey="deep" stackId="s" fill="var(--color-deep)" />}
        {hasStages && <Bar dataKey="core" stackId="s" fill="var(--color-core)" />}
        {hasStages && <Bar dataKey="rem" stackId="s" fill="var(--color-rem)" />}
        {hasOther && <Bar dataKey="other" stackId="s" fill="var(--color-other)" radius={[3, 3, 0, 0]} />}
        <Line dataKey="sleep7" type="monotone" stroke="var(--color-sleep7)" strokeWidth={2} dot={false} connectNulls />
      </ComposedChart>
    </ChartContainer>
  )
}

/** Uma métrica diária (pontos) com a média móvel de 7 dias (linha). */
export function DailyTrendChart({
  data,
  valueKey,
  avgKey,
  label,
  unit,
  color,
}: {
  data: HealthPoint[]
  valueKey: "hrv" | "rhr"
  avgKey: "hrv7" | "rhr7"
  label: string
  unit: string
  color: string
}) {
  const config = {
    [valueKey]: { label: `${label} (${unit})`, color },
    [avgKey]: { label: "Média 7 dias", color: "var(--primary)" },
  } satisfies ChartConfig
  return (
    <ChartContainer config={config} className="aspect-auto h-48 w-full">
      <LineChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} minTickGap={20} />
        <YAxis tickLine={false} axisLine={false} width={32} domain={["dataMin - 5", "dataMax + 5"]} allowDecimals={false} />
        <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
        <ChartLegend content={<ChartLegendContent />} />
        <Line
          dataKey={valueKey}
          type="monotone"
          stroke={`var(--color-${valueKey})`}
          strokeOpacity={0.45}
          strokeWidth={1.5}
          dot={{ r: 2, fill: `var(--color-${valueKey})`, strokeOpacity: 0 }}
          connectNulls
        />
        <Line dataKey={avgKey} type="monotone" stroke={`var(--color-${avgKey})`} strokeWidth={2.5} dot={false} connectNulls />
      </LineChart>
    </ChartContainer>
  )
}

const waterConfig = {
  water: { label: "Água (L)", color: "var(--water)" },
} satisfies ChartConfig

/** Água por dia (litros) com a linha da meta-base. */
export function WaterChart({ data, goal }: { data: HealthPoint[]; goal: number }) {
  const max = Math.max(goal, ...data.map((d) => d.water ?? 0))
  return (
    <ChartContainer config={waterConfig} className="aspect-auto h-48 w-full">
      <BarChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} minTickGap={20} />
        <YAxis tickLine={false} axisLine={false} width={32} domain={[0, Math.ceil(max + 0.5)]} allowDecimals={false} />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(value) => (
                <div className="flex w-full items-center justify-between gap-3">
                  <span className="text-muted-foreground">Água</span>
                  <span className="font-medium tabular-nums">
                    {Number(value).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 })} L
                  </span>
                </div>
              )}
            />
          }
        />
        <ReferenceLine
          y={goal}
          stroke="var(--muted-foreground)"
          strokeDasharray="4 4"
          label={{ value: "Meta", position: "insideTopRight", fill: "var(--muted-foreground)", fontSize: 11 }}
        />
        <Bar dataKey="water" fill="var(--color-water)" radius={[3, 3, 0, 0]}>
          {data.map((d, i) => (
            // Dia com a meta batida em cor cheia; os outros mais claros.
            <Cell key={i} fillOpacity={d.water !== null && d.water >= goal ? 1 : 0.45} />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}
