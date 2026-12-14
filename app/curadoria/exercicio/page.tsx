import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import { ChevronLeftIcon } from "lucide-react"

import { PageHeader } from "@/components/app/page-header"
import { ExerciseEditor } from "@/components/curadoria/exercise-editor"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { relationLabels, sourceLabels, statusLabels } from "@/lib/exercises/labels"
import { getCuratorOrNull, getForCuration, getTaxonomy, nextInReview } from "@/lib/services/curation"
import { requirePageSession } from "@/lib/services/session"

export const metadata: Metadata = { title: "Revisar exercício" }

export default function CuradoriaExercicioPage({ searchParams }: PageProps<"/curadoria/exercicio">) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-3" aria-busy="true" aria-label="Carregando exercício">
          <Skeleton className="h-12 w-80" />
          <Skeleton className="h-[32rem]" />
        </div>
      }
    >
      <CuradoriaExercicio searchParams={searchParams} />
    </Suspense>
  )
}

const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" })

async function CuradoriaExercicio({ searchParams }: Pick<PageProps<"/curadoria/exercicio">, "searchParams">) {
  await connection()
  const { id } = await searchParams
  if (typeof id !== "string" || !id) notFound()
  await requirePageSession(`/curadoria/exercicio?id=${id}`)
  if (!(await getCuratorOrNull())) notFound()

  const [exercise, taxonomy, nextId] = await Promise.all([getForCuration(id), getTaxonomy(), nextInReview(id)])
  if (!exercise) notFound()

  const relations = [
    ...exercise.relationsFrom.map((r) => ({ kind: r.kind, other: r.to, direction: "para" as const })),
    ...exercise.relationsTo.map((r) => ({ kind: r.kind, other: r.from, direction: "de" as const })),
  ]
  const usage = exercise._count.templateItems + exercise._count.sessionItems

  return (
    <>
      <Button variant="ghost" size="sm" className="mb-2 -ml-2" nativeButton={false} render={<Link href="/curadoria" />}>
        <ChevronLeftIcon data-icon="inline-start" />
        Curadoria
      </Button>
      <PageHeader
        eyebrow={
          <>
            {statusLabels[exercise.status]} · {sourceLabels[exercise.source]}
            {exercise.nameEn ? ` · ${exercise.nameEn}` : ""}
          </>
        }
        title={exercise.name}
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_18rem]">
        <ExerciseEditor
          key={exercise.updatedAt.toISOString()}
          nextId={nextId}
          taxonomy={taxonomy}
          exercise={{
            id: exercise.id,
            status: exercise.status,
            name: exercise.name,
            aliases: exercise.aliases,
            purpose: exercise.purpose,
            steps: exercise.steps,
            cues: exercise.cues,
            commonErrors: exercise.commonErrors,
            notes: exercise.notes,
            category: exercise.category,
            tracking: exercise.tracking,
            level: exercise.level,
            movementPattern: exercise.movementPattern,
            mechanic: exercise.mechanic,
            laterality: exercise.laterality,
            fatigueCost: exercise.fatigueCost,
            impact: exercise.impact,
            eccentricFocus: exercise.eccentricFocus,
            muscles: exercise.muscles,
            equipment: exercise.equipment,
            tags: exercise.tags,
            cautions: exercise.cautions.map((c) => ({
              region: c.region,
              condition: c.condition,
              severity: c.severity,
              guidance: c.guidance,
            })),
          }}
        />

        <aside className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="font-bold">Revisão</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              <p>
                {exercise.reviewedAt
                  ? `Aprovado por ${exercise.reviewedBy?.name ?? "—"} em ${dateFormat.format(exercise.reviewedAt)}`
                  : "Ainda não aprovado"}
              </p>
              <p className="text-muted-foreground">
                {usage > 0 ? `Usado em ${usage} item(ns) de treino` : "Ainda não usado em treinos"}
              </p>
              {exercise.sourceUrl && (
                <a href={exercise.sourceUrl} target="_blank" rel="noreferrer" className="text-primary underline-offset-4 hover:underline">
                  Ver na fonte original
                </a>
              )}
              {exercise.license && (
                <p className="text-xs text-muted-foreground">
                  Licença {exercise.license}
                  {exercise.licenseAuthor ? ` · ${exercise.licenseAuthor}` : ""}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-bold">Progressões e variações</CardTitle>
            </CardHeader>
            <CardContent>
              {relations.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma ligação.</p>
              ) : (
                <ul className="flex flex-col gap-2 text-sm">
                  {relations.map((r) => (
                    <li key={`${r.direction}-${r.kind}-${r.other.id}`} className="flex items-center gap-2">
                      <Badge variant="outline">
                        {r.direction === "para" ? relationLabels[r.kind] : `${relationLabels[r.kind]} de`}
                      </Badge>
                      <Link href={`/curadoria/exercicio?id=${r.other.id}`} className="truncate hover:underline">
                        {r.other.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-xs text-muted-foreground">Edição das ligações chega numa próxima versão.</p>
            </CardContent>
          </Card>
        </aside>
      </div>
    </>
  )
}
