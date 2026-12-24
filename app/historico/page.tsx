import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { ChevronDownIcon, ChevronRightIcon, SlidersHorizontalIcon } from "lucide-react"
import { connection } from "next/server"

import { PageHeader } from "@/components/app/page-header"
import { OriginBadge } from "@/components/historico/origin-badge"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  getHistory,
  watchSummary,
  type HistoryItem,
  type HistoryKindFilter,
  type HistoryOriginFilter,
} from "@/lib/services/history"
import { sessionColor } from "@/lib/session-color"
import { requirePageSession } from "@/lib/services/session"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Histórico" }

const PERIODS = [30, 90, 365] as const
const ORIGINS: { value?: HistoryOriginFilter; label: string }[] = [
  { label: "Todos" },
  { value: "app", label: "Prime Atleta" },
  { value: "watch", label: "Apple Watch" },
]
const KINDS: { value?: HistoryKindFilter; label: string }[] = [
  { label: "Todos" },
  { value: "futebol", label: "Futebol" },
  { value: "academia", label: "Academia" },
  { value: "outros", label: "Outros" },
]

type Filters = { dias: number; origem?: HistoryOriginFilter; tipo?: HistoryKindFilter }

export default function HistoricoPage({ searchParams }: PageProps<"/historico">) {
  return (
    <Suspense fallback={<HistoricoSkeleton />}>
      <Historico searchParams={searchParams} />
    </Suspense>
  )
}

async function Historico({ searchParams }: Pick<PageProps<"/historico">, "searchParams">) {
  await connection()
  await requirePageSession("/historico")
  const params = await searchParams
  const dias = PERIODS.find((p) => String(p) === params.dias) ?? 30
  const origem = ORIGINS.find((o) => o.value && o.value === params.origem)?.value
  const tipo = KINDS.find((k) => k.value && k.value === params.tipo)?.value
  const filters: Filters = { dias, origem, tipo }
  const history = await getHistory({ days: dias, origin: origem, kind: tipo })

  return (
    <>
      <PageHeader eyebrow="Tudo o que foi feito" title="Histórico" />

      <div className="mb-4 flex flex-col gap-3 md:mb-5">
        <FilterGroup
          label="Tipo"
          options={KINDS.map((k) => ({ label: k.label, href: hrefWith(filters, { tipo: k.value }), active: tipo === k.value }))}
        />
        <details className="group/filters" open={dias !== 30 || !!origem}>
          <summary className="flex min-h-10 w-fit cursor-pointer list-none items-center gap-2 rounded-md text-sm text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
            <SlidersHorizontalIcon className="size-4" />
            Período e origem
            <ChevronDownIcon className="size-4 transition-transform group-open/filters:rotate-180 motion-reduce:transition-none" />
          </summary>
          <div className="mt-2 flex flex-col gap-3 md:flex-row md:gap-6">
            <FilterGroup
              label="Período"
              showLabel
              options={PERIODS.map((p) => ({ label: p === 365 ? "1 ano" : `${p} dias`, href: hrefWith(filters, { dias: p }), active: dias === p }))}
            />
            <FilterGroup
              label="Origem"
              showLabel
              options={ORIGINS.map((o) => ({ label: o.label, href: hrefWith(filters, { origem: o.value }), active: origem === o.value }))}
            />
          </div>
        </details>
      </div>

      <p className="mb-3 text-sm text-muted-foreground">
        {history.total} {history.total === 1 ? "treino" : "treinos"} em {dias === 365 ? "1 ano" : `${dias} dias`}
        {!origem && history.counts.watch > 0 && (
          <>
            {" "}
            · {history.counts.watch} só do Apple Watch (RPE ~ estimado pela FC)
          </>
        )}
      </p>

      {history.days.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-start gap-3">
            <p className="text-sm text-muted-foreground">Nenhum treino nesse período com esses filtros.</p>
            {(origem || tipo || dias !== 30) && (
              <Link href="/historico" className="text-sm font-medium text-primary underline underline-offset-4">
                Limpar filtros
              </Link>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3 md:gap-4">
          {history.days.map((day) => (
            <Card key={day.key} className="gap-0 py-0">
              <div className="flex items-baseline justify-between border-b px-4 py-3 md:px-6">
                <h2 className="text-sm font-semibold">{day.label}</h2>
                <p className="text-xs text-muted-foreground">
                  {day.items.length} {day.items.length === 1 ? "treino" : "treinos"}
                  {day.load > 0 && <> · carga {day.load}</>}
                </p>
              </div>
              <ul className="divide-y">
                {day.items.map((item) => (
                  <HistoryRow key={item.key} item={item} />
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </>
  )
}

function HistoryRow({ item }: { item: HistoryItem }) {
  const watch = item.watch ? watchSummary(item.watch) : ""
  return (
    <li>
      <Link
        href={item.href}
        className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none md:px-6"
      >
        <span
          className={cn("h-10 w-1 shrink-0 rounded-full", sessionColor(item.kind))}
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="truncate text-sm font-medium">{item.title}</p>
            {item.origin !== "APP" && <OriginBadge origin={item.origin} />}
          </div>
          <p className="truncate text-xs text-muted-foreground">
            {item.time} · {item.durationMin ?? "—"} min · RPE {item.rpeEstimated ? "~" : ""}
            {item.rpe ?? "—"}
            {item.load ? ` · carga ${item.load}` : ""}
          </p>
          {item.highlight && item.highlight !== "—" && item.origin !== "WATCH" && (
            <p className="truncate text-xs text-muted-foreground">{item.highlight}</p>
          )}
          {watch && <p className="truncate text-xs text-muted-foreground">Apple Watch · {watch}</p>}
        </div>
        <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  )
}

function FilterGroup({ label, showLabel, options }: { label: string; showLabel?: boolean; options: { label: string; href: string; active: boolean }[] }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1.5">
      {showLabel && <span className="text-xs text-muted-foreground">{label}</span>}
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <Link
            key={o.label}
            href={o.href}
            scroll={false}
            aria-current={o.active ? "true" : undefined}
            className={cn(
              "flex h-10 items-center rounded-full border px-4 text-sm transition-colors",
              o.active ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
            )}
          >
            {o.label}
          </Link>
        ))}
      </div>
    </div>
  )
}

function hrefWith(current: Filters, change: Partial<Filters>) {
  const next = { ...current, ...change }
  const params = new URLSearchParams()
  if (next.dias !== 30) params.set("dias", String(next.dias))
  if (next.origem) params.set("origem", next.origem)
  if (next.tipo) params.set("tipo", next.tipo)
  const qs = params.toString()
  return qs ? `/historico?${qs}` : "/historico"
}

function HistoricoSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Carregando histórico">
      <Skeleton className="h-12 w-1/2" />
      <Skeleton className="h-10" />
      <Skeleton className="h-40" />
      <Skeleton className="h-40" />
    </div>
  )
}
