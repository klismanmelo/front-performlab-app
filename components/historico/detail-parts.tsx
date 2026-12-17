import Link from "next/link"
import { ChevronLeftIcon } from "lucide-react"

import { HrChart } from "@/components/historico/hr-chart"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { formatNumber } from "@/lib/format"

export type Stat = { label: string; value: string; hint?: string }

/** Números do treino em grade: duração, RPE, carga, FC... */
export function StatGrid({ stats }: { stats: Stat[] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
      {stats.map((s) => (
        <Card key={s.label} className="gap-1 py-4">
          <CardContent className="px-4">
            <dt className="text-xs text-muted-foreground">{s.label}</dt>
            <dd className="text-2xl font-bold tabular-nums">{s.value}</dd>
            {s.hint && <dd className="text-xs text-muted-foreground">{s.hint}</dd>}
          </CardContent>
        </Card>
      ))}
    </dl>
  )
}

export function BackToHistory() {
  return (
    <Link
      href="/historico"
      className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ChevronLeftIcon className="size-4" aria-hidden />
      Histórico
    </Link>
  )
}

type WatchBlock = {
  name: string
  startTime: string
  endTime: string
  durationMin: number
  distanceKm: number | null
  avgHr: number | null
  maxHr: number | null
  minHr: number | null
  kcal: number | null
  intensityMet: number | null
  hrRecovery1Min: number | null
  source: string | null
  hr: { min: number; bpm: number }[]
}

/** Números do Apple Watch e a FC minuto a minuto, com tabela para quem não lê o gráfico. */
export function WatchCard({ watch, title = "Apple Watch" }: { watch: WatchBlock; title?: string }) {
  const rows = [
    ["Treino no Saúde", watch.name],
    ["Horário", `${watch.startTime}–${watch.endTime} (${watch.durationMin} min)`],
    watch.distanceKm ? ["Distância", `${formatNumber(watch.distanceKm, 2)} km`] : null,
    watch.avgHr ? ["FC média", `${watch.avgHr} bpm`] : null,
    watch.maxHr ? ["FC máxima", `${watch.maxHr} bpm`] : null,
    watch.minHr ? ["FC mínima", `${watch.minHr} bpm`] : null,
    watch.kcal ? ["Calorias ativas", `${watch.kcal} kcal`] : null,
    watch.intensityMet ? ["Intensidade", `${formatNumber(watch.intensityMet, 1)} MET`] : null,
    watch.hrRecovery1Min ? ["Recuperação da FC (1 min)", `−${watch.hrRecovery1Min} bpm`] : null,
    watch.source ? ["Fonte", watch.source] : null,
  ].filter((r): r is string[] => r !== null)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg font-bold">{title}</CardTitle>
        <CardDescription>Gravado no relógio e importado do app Saúde.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {watch.hr.length > 1 ? (
          <div>
            <p className="mb-2 text-sm font-medium">Frequência cardíaca (bpm)</p>
            <HrChart data={watch.hr} />
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer text-xs text-muted-foreground">Ver FC em tabela</summary>
              <table className="mt-2 w-full max-w-xs text-xs">
                <thead>
                  <tr className="text-left text-muted-foreground">
                    <th className="py-1 font-normal">Minuto</th>
                    <th className="py-1 font-normal">FC (bpm)</th>
                  </tr>
                </thead>
                <tbody>
                  {watch.hr.map((p) => (
                    <tr key={p.min}>
                      <td className="py-0.5 tabular-nums">{p.min}</td>
                      <td className="py-0.5 tabular-nums">{p.bpm}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">O relógio não enviou a FC minuto a minuto deste treino.</p>
        )}
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3 border-b pb-2">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-right font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  )
}
