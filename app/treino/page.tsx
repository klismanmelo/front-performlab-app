import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { ChevronRightIcon } from "lucide-react"

import { PageHeader } from "@/components/app/page-header"
import { ResumeWorkoutBanner } from "@/components/treino/resume-workout-banner"
import { FootballLogger } from "@/components/treino/football-logger"
import { WorkoutLogger } from "@/components/treino/workout-logger"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  getFootballForLogger,
  getFreeWorkout,
  getWorkoutForLogger,
  hasFootballPlannedToday,
  listExercises,
  listTemplates,
} from "@/lib/services/workouts"
import { requirePageSession } from "@/lib/services/session"

export const metadata: Metadata = { title: "Registrar treino" }

export default function TreinoPage({ searchParams }: PageProps<"/treino">) {
  return (
    <Suspense fallback={<TreinoSkeleton />}>
      <Treino searchParams={searchParams} />
    </Suspense>
  )
}

async function Treino({ searchParams }: Pick<PageProps<"/treino">, "searchParams">) {
  const params = await searchParams
  await requirePageSession("/treino")
  const templateId = typeof params.templateId === "string" ? params.templateId : undefined
  const choosing = params.trocar === "1"
  const free = params.livre === "1"

  if (params.jogo === "1") return <FootballLogger data={await getFootballForLogger()} />

  const [workout, templates, catalog, footballToday] = await Promise.all([
    free ? getFreeWorkout() : choosing ? null : getWorkoutForLogger(templateId),
    listTemplates(),
    listExercises(),
    hasFootballPlannedToday(),
  ])

  if (!workout) return <TemplatePicker templates={templates} footballToday={footballToday} />

  return (
    <WorkoutLogger
      key={`${workout.free ? "livre" : workout.templateId}-${workout.plannedSessionId}`}
      workout={workout}
      catalog={catalog.map(({ id, name }) => ({ id, name }))}
    />
  )
}

function TemplatePicker({
  templates,
  footballToday,
}: {
  templates: Awaited<ReturnType<typeof listTemplates>>
  footballToday: boolean
}) {
  return (
    <>
      <PageHeader eyebrow="Registrar treino" title="Qual treino hoje?" />
      <ResumeWorkoutBanner className="mb-4" />
      <Link href="/treino?jogo=1" className="group mb-3 block">
        <Card className={footballToday ? "border-primary transition-colors group-hover:bg-muted/40" : "transition-colors group-hover:bg-muted/40"}>
          <CardContent className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-heading text-lg font-bold">Jogo ou campo</p>
              <p className="text-sm text-muted-foreground">
                {footballToday ? "Planejado para hoje · " : ""}Duração e RPE para a carga; usa o futebol do Apple Watch se já chegou
              </p>
            </div>
            <ChevronRightIcon className="size-5 text-muted-foreground" />
          </CardContent>
        </Card>
      </Link>
      <Link href="/treino?livre=1" className="group mb-3 block">
        <Card className="border-dashed transition-colors group-hover:bg-muted/40">
          <CardContent className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-heading text-lg font-bold">Treino personalizado</p>
              <p className="text-sm text-muted-foreground">
                Monte o seu (funcional, musculação…): exercícios por reps ou tempo. Dá para salvar e repetir
              </p>
            </div>
            <ChevronRightIcon className="size-5 text-muted-foreground" />
          </CardContent>
        </Card>
      </Link>
      {templates.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhum modelo de treino cadastrado. Rode <code>npm run db:seed</code> para criar os treinos A, B e C.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {templates.map((t) => (
            <Link key={t.id} href={`/treino?templateId=${t.id}`} className="group">
              <Card className="transition-colors group-hover:bg-muted/40">
                <CardContent className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-heading text-lg font-bold">{t.name}</p>
                    <p className="text-sm text-muted-foreground">{t._count.exercises} exercícios</p>
                  </div>
                  <ChevronRightIcon className="size-5 text-muted-foreground" />
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  )
}

function TreinoSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Carregando treino">
      <Skeleton className="h-32" />
      <Skeleton className="h-48" />
      <Skeleton className="h-48" />
    </div>
  )
}
