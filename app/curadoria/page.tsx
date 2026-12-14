import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import { ChevronRightIcon, SearchIcon } from "lucide-react"

import { PageHeader } from "@/components/app/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import type { ExerciseStatus } from "@/generated/prisma/client"
import { categoryLabels, levelLabels, statusLabels } from "@/lib/exercises/labels"
import { curationStatuses, getCuratorOrNull, listForCuration } from "@/lib/services/curation"
import { requirePageSession } from "@/lib/services/session"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Curadoria de exercícios" }

export default function CuradoriaPage({ searchParams }: PageProps<"/curadoria">) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-3" aria-busy="true" aria-label="Carregando curadoria">
          <Skeleton className="h-12 w-64" />
          <Skeleton className="h-10" />
          <Skeleton className="h-96" />
        </div>
      }
    >
      <Curadoria searchParams={searchParams} />
    </Suspense>
  )
}

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined)

async function Curadoria({ searchParams }: Pick<PageProps<"/curadoria">, "searchParams">) {
  await connection()
  await requirePageSession("/curadoria")
  if (!(await getCuratorOrNull())) notFound()

  const params = await searchParams
  const status = curationStatuses.find((s) => s === one(params.status)) ?? "IN_REVIEW"
  const q = one(params.q) ?? ""
  const page = Number(one(params.pagina)) || 1
  const data = await listForCuration({ status, q, page })

  const href = (next: { status?: ExerciseStatus; pagina?: number }) => {
    const sp = new URLSearchParams()
    const s = next.status ?? status
    if (s !== "IN_REVIEW") sp.set("status", s)
    if (q) sp.set("q", q)
    if (next.pagina && next.pagina > 1) sp.set("pagina", String(next.pagina))
    const qs = sp.toString()
    return qs ? `/curadoria?${qs}` : "/curadoria"
  }

  return (
    <>
      <PageHeader eyebrow="Banco de exercícios" title="Curadoria" />

      <nav className="mb-3 flex flex-wrap gap-2" aria-label="Status">
        {curationStatuses.map((s) => (
          <Link
            key={s}
            href={href({ status: s })}
            aria-current={s === status ? "page" : undefined}
            className={cn(
              "inline-flex h-8 items-center gap-2 rounded-lg border px-3 text-sm transition-colors",
              s === status ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
            )}
          >
            {statusLabels[s]}
            <span className="tabular-nums opacity-70">{data.counts[s] ?? 0}</span>
          </Link>
        ))}
      </nav>

      <form action="/curadoria" className="mb-4 flex gap-2">
        {status !== "IN_REVIEW" && <input type="hidden" name="status" value={status} />}
        <div className="relative flex-1 md:max-w-sm">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" defaultValue={q} placeholder="Buscar por nome (pt ou en)" className="pl-8" aria-label="Buscar" />
        </div>
        <Button type="submit" variant="outline">
          Buscar
        </Button>
      </form>

      <Card className="py-0">
        <CardContent className="px-0">
          {data.items.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">Nenhum exercício {q ? `com “${q}” ` : ""}neste status.</p>
          ) : (
            <ul className="divide-y">
              {data.items.map((e) => (
                <li key={e.id}>
                  <Link href={`/curadoria/exercicio?id=${e.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{e.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {[e.nameEn, categoryLabels[e.category], e.level ? levelLabels[e.level] : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <div className="hidden flex-wrap justify-end gap-1 md:flex">
                      {e.tags.slice(0, 4).map((t) => (
                        <Badge key={t} variant="secondary">
                          {t}
                        </Badge>
                      ))}
                    </div>
                    <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {data.pages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            Página {data.page} de {data.pages} · {data.total} exercícios
          </span>
          <div className="flex gap-2">
            {data.page > 1 && (
              <Button variant="outline" size="sm" nativeButton={false} render={<Link href={href({ pagina: data.page - 1 })} />}>
                Anterior
              </Button>
            )}
            {data.page < data.pages && (
              <Button variant="outline" size="sm" nativeButton={false} render={<Link href={href({ pagina: data.page + 1 })} />}>
                Próxima
              </Button>
            )}
          </div>
        </div>
      )}
    </>
  )
}
