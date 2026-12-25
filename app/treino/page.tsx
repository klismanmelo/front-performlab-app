import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { ChevronRightIcon, DumbbellIcon, GoalIcon, PlusIcon, TimerIcon, type LucideIcon } from "lucide-react"

import { PageHeader } from "@/components/app/page-header"
import { ResumeWorkoutBanner } from "@/components/treino/resume-workout-banner"
import { FootballLogger } from "@/components/treino/football-logger"
import { IntervalLogger } from "@/components/treino/interval-logger"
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
import { getIntervalForLogger, listIntervalProtocols } from "@/lib/services/intervals"
import { requirePageSession } from "@/lib/services/session"
import { cn } from "@/lib/utils"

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
  if (typeof params.intervalado === "string") {
    const interval = await getIntervalForLogger(params.intervalado)
    if (interval) return <IntervalLogger data={interval} />
  }

  const [workout, templates, catalog, footballToday, intervals] = await Promise.all([
    free ? getFreeWorkout() : choosing ? null : getWorkoutForLogger(templateId),
    listTemplates(),
    listExercises(),
    hasFootballPlannedToday(),
    listIntervalProtocols(),
  ])

  if (!workout) {
    const planned = choosing ? await getWorkoutForLogger() : null
    return (
      <TemplatePicker
        templates={templates}
        todayTemplateId={planned?.templateId ?? null}
        footballToday={footballToday}
        intervals={intervals}
      />
    )
  }

  return (
    <WorkoutLogger
      key={`${workout.free ? "livre" : workout.templateId}-${workout.plannedSessionId}`}
      workout={workout}
      catalog={catalog.map(({ id, name }) => ({ id, name }))}
    />
  )
}

type Option = { key: string; href: string; icon: LucideIcon; iconClass: string; title: string; text: string; today: boolean }

function TemplatePicker({
  templates,
  todayTemplateId,
  footballToday,
  intervals,
}: {
  templates: Awaited<ReturnType<typeof listTemplates>>
  todayTemplateId: string | null
  footballToday: boolean
  intervals: Awaited<ReturnType<typeof listIntervalProtocols>>
}) {
  const mine: Option[] = templates.map((t) => ({
    key: t.id,
    href: `/treino?templateId=${t.id}`,
    icon: DumbbellIcon,
    iconClass: "text-primary",
    title: t.name,
    text: `${t._count.exercises} exercícios`,
    today: t.id === todayTemplateId,
  }))
  const others: Option[] = [
    {
      key: "jogo",
      href: "/treino?jogo=1",
      icon: GoalIcon,
      iconClass: "text-football",
      title: "Jogo ou campo",
      text: "Duração e esforço. Usa o futebol do Apple Watch, se já chegou.",
      today: footballToday,
    },
    ...intervals.map((p) => ({
      key: p.slug,
      href: `/treino?intervalado=${p.slug}`,
      icon: TimerIcon,
      iconClass: "text-run",
      title: p.name,
      text: `Intervalado com timer: ${p.summary}`,
      today: p.plannedToday,
    })),
    {
      key: "livre",
      href: "/treino?livre=1",
      icon: PlusIcon,
      iconClass: "text-muted-foreground",
      title: "Treino personalizado",
      text: "Monte na hora, por repetições ou tempo. Dá para salvar e repetir.",
      today: false,
    },
  ]
  const today = [...mine, ...others].filter((o) => o.today)

  return (
    <>
      <PageHeader eyebrow="Registrar treino" title="Qual treino hoje?" />
      <ResumeWorkoutBanner className="mb-4" />
      <div className="flex flex-col gap-6">
        <OptionList title="Para hoje" options={today} highlight />
        <OptionList title="Meus treinos" options={mine.filter((o) => !o.today)} />
        <OptionList title={mine.length || today.length ? "Outros" : "Como você treina"} options={others.filter((o) => !o.today)} />
      </div>
    </>
  )
}

function OptionList({ title, options, highlight }: { title: string; options: Option[]; highlight?: boolean }) {
  if (!options.length) return null
  return (
    <section>
      <h2 className="mb-2 eyebrow text-muted-foreground">{title}</h2>
      <div className="grid gap-3 md:grid-cols-2">
        {options.map((o) => (
          <Link key={o.key} href={o.href} className="group rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
            <Card className={cn("h-full justify-center transition-colors group-hover:bg-muted/40", highlight && "ring-2 ring-primary")}>
              <CardContent className="flex items-center gap-4">
                <o.icon className={cn("size-6 shrink-0", o.iconClass)} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="font-heading text-lg leading-snug font-bold">{o.title}</p>
                  <p className="text-sm text-muted-foreground">{o.text}</p>
                </div>
                <ChevronRightIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </section>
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
