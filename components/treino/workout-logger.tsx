"use client"

import { useMemo, useState } from "react"
import { CheckIcon, PauseIcon, PlayIcon, PlusIcon } from "lucide-react"

import { PageHeader } from "@/components/app/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { equipmentOptions, plannedWorkout, type PlannedExercise } from "@/lib/mock-data"
import { cn } from "@/lib/utils"
import { useStopwatch } from "./use-stopwatch"

type SetRow = { a: string; b: string; done: boolean }
type ExerciseState = Record<string, SetRow[]>

const parseNum = (v: string) => Number(v.replace(",", ".")) || 0
const formatKg = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })

function initialState(): ExerciseState {
  return Object.fromEntries(
    plannedWorkout.exercises.map((ex) => [
      ex.id,
      ex.sets.map(([a, b]) => ({ a, b, done: false })),
    ])
  )
}

export function WorkoutLogger() {
  const timer = useStopwatch()
  const [sets, setSets] = useState<ExerciseState>(initialState)
  const [rpe, setRpe] = useState<number | null>(null)

  const exercises: PlannedExercise[] = plannedWorkout.exercises

  const summary = useMemo(() => {
    let total = 0
    let done = 0
    let volume = 0
    for (const ex of exercises) {
      for (const row of sets[ex.id]) {
        total++
        if (row.done) {
          done++
          if (ex.countsVolume) volume += parseNum(row.a) * parseNum(row.b)
        }
      }
    }
    return { total, done, volume }
  }, [exercises, sets])

  function updateRow(exId: string, index: number, patch: Partial<SetRow>) {
    setSets((prev) => ({
      ...prev,
      [exId]: prev[exId].map((row, i) => (i === index ? { ...row, ...patch } : row)),
    }))
  }

  function addRow(exId: string) {
    setSets((prev) => {
      const last = prev[exId].at(-1) ?? { a: "", b: "", done: false }
      return { ...prev, [exId]: [...prev[exId], { ...last, done: false }] }
    })
  }

  function finish() {
    timer.pause()
    toast.add({
      title: "Treino registrado (demonstração)",
      description: `${summary.done}/${summary.total} séries · ${formatKg(summary.volume)} kg · ${timer.label}${rpe ? ` · RPE ${rpe}` : ""}. Nada foi salvo ainda.`,
      type: "success",
    })
  }

  const started = timer.running || timer.seconds > 0

  return (
    <>
      <PageHeader eyebrow={plannedWorkout.dateLabel} title={plannedWorkout.title} className="md:hidden" />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px] lg:items-start">
        <div className="flex flex-col gap-4">
          {/* Cabeçalho do treino + cronômetro */}
          <Card className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 bg-card/95 backdrop-blur md:static md:bg-card">
            <CardContent className="flex flex-col gap-4">
              <div className="hidden md:block">
                <p className="text-xs font-medium tracking-[0.12em] text-muted-foreground uppercase">
                  {plannedWorkout.dateLabel}
                </p>
                <h1 className="mt-1 text-3xl font-bold">{plannedWorkout.title}</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {started ? "Em andamento" : "Pronto para começar"} · {plannedWorkout.subtitle}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Duração</p>
                  <p className="font-heading text-4xl font-bold tabular-nums">{timer.label}</p>
                </div>
                <div className="ml-auto flex items-center gap-2 md:ml-4">
                  <div className="text-right text-xs text-muted-foreground md:hidden">
                    <p className="font-semibold text-foreground tabular-nums">
                      {summary.done}/{summary.total} séries
                    </p>
                    <p className="tabular-nums">{formatKg(summary.volume)} kg</p>
                  </div>
                  {timer.running ? (
                    <Button size="lg" variant="secondary" className="h-11 px-4 text-base" onClick={timer.pause}>
                      <PauseIcon /> Pausar
                    </Button>
                  ) : (
                    <Button size="lg" className="h-11 px-4 text-base font-semibold" onClick={timer.start}>
                      <PlayIcon className="fill-current" /> {started ? "Retomar" : "Iniciar treino"}
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {exercises.map((ex) => (
            <ExerciseCard
              key={ex.id}
              exercise={ex}
              rows={sets[ex.id]}
              onChange={(i, patch) => updateRow(ex.id, i, patch)}
              onAdd={() => addRow(ex.id)}
            />
          ))}

          <Button variant="outline" className="h-11 border-dashed text-muted-foreground">
            <PlusIcon /> Adicionar exercício (busca na biblioteca)
          </Button>
        </div>

        {/* Coluna lateral */}
        <div className="flex flex-col gap-4 lg:sticky lg:top-8">
          <Card className="hidden md:flex">
            <CardHeader>
              <CardTitle className="text-base font-bold">Resumo ao vivo</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2">
                <SummaryTile label="Séries feitas" value={`${summary.done}/${summary.total}`} />
                <SummaryTile label="Volume" value={`${formatKg(summary.volume)} kg`} />
                <SummaryTile label="FC média" value="— bpm" />
                <SummaryTile label="Calorias" value="— kcal" />
              </div>
              <p className="text-xs text-muted-foreground">
                FC e calorias chegam do Apple Watch ao sincronizar.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold">Ao finalizar</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label>Esforço percebido (RPE)</Label>
                <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Esforço percebido">
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={rpe === n}
                      onClick={() => setRpe(n)}
                      className={cn(
                        "h-11 rounded-lg border bg-input/30 font-heading text-base font-semibold tabular-nums transition-colors hover:bg-input/50",
                        rpe === n && "border-primary bg-primary text-primary-foreground hover:bg-primary"
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Escolha de 1 (muito leve) a 10 (máximo)</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="energia">Energia (1–5)</Label>
                  <Input id="energia" inputMode="numeric" defaultValue="4" className="h-11 text-center" />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="dor">Dor muscular (0–10)</Label>
                  <Input id="dor" inputMode="numeric" defaultValue="2" className="h-11 text-center" />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="equipamento">Equipamento</Label>
                <NativeSelect id="equipamento" className="w-full [&_select]:h-11 [&_select]:text-base md:[&_select]:text-sm">
                  {equipmentOptions.map((opt) => (
                    <NativeSelectOption key={opt} value={opt}>
                      {opt}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="notas">Notas</Label>
                <Textarea id="notas" placeholder="Como se sentiu, dores, ajustes de carga…" />
              </div>

              <Button size="lg" className="h-12 text-base font-semibold" onClick={finish}>
                <CheckIcon /> Finalizar treino
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}

function SummaryTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted/60 p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-heading text-xl font-bold tabular-nums">{value}</p>
    </div>
  )
}

function ExerciseCard({
  exercise,
  rows,
  onChange,
  onAdd,
}: {
  exercise: PlannedExercise
  rows: SetRow[]
  onChange: (index: number, patch: Partial<SetRow>) => void
  onAdd: () => void
}) {
  const allDone = rows.every((r) => r.done)
  return (
    <Card className={cn(allDone && "ring-primary/40")}>
      <CardHeader>
        <CardTitle className="text-base font-bold">{exercise.name}</CardTitle>
        <CardDescription className="flex flex-col gap-0.5 text-xs md:flex-row md:justify-between">
          <span>{exercise.last}</span>
          <span className="md:order-first md:hidden">{exercise.target}</span>
        </CardDescription>
        <p className="col-start-2 row-span-2 row-start-1 hidden self-start text-xs text-muted-foreground md:block">
          {exercise.target}
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <div className="grid grid-cols-[2rem_1fr_1fr_2.75rem] gap-2 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
          <span>Série</span>
          <span className="truncate">{exercise.columns[0]}</span>
          <span className="truncate">{exercise.columns[1]}</span>
          <span className="text-center">Feito</span>
        </div>
        {rows.map((row, i) => (
          <div key={i} className="grid grid-cols-[2rem_1fr_1fr_2.75rem] items-center gap-2">
            <span className="font-heading font-semibold tabular-nums">{i + 1}</span>
            <Input
              aria-label={`${exercise.columns[0]} série ${i + 1}`}
              value={row.a}
              inputMode="decimal"
              onChange={(e) => onChange(i, { a: e.target.value })}
              className={cn("h-11 text-center tabular-nums", row.done && "border-primary/30 text-primary")}
            />
            <Input
              aria-label={`${exercise.columns[1]} série ${i + 1}`}
              value={row.b}
              inputMode={exercise.columns[1] === "Lado" ? "text" : "decimal"}
              onChange={(e) => onChange(i, { b: e.target.value })}
              className={cn("h-11 text-center tabular-nums", row.done && "border-primary/30 text-primary")}
            />
            <button
              type="button"
              aria-pressed={row.done}
              aria-label={`Marcar série ${i + 1} como feita`}
              onClick={() => onChange(i, { done: !row.done })}
              className={cn(
                "grid size-11 place-items-center rounded-lg border bg-input/30 text-muted-foreground transition-colors hover:bg-input/50",
                row.done && "border-primary bg-primary text-primary-foreground hover:bg-primary"
              )}
            >
              <CheckIcon className="size-5" strokeWidth={row.done ? 3 : 2} />
            </button>
          </div>
        ))}
        <Button variant="outline" size="sm" className="mt-1 w-fit border-dashed" onClick={onAdd}>
          <PlusIcon /> Adicionar série
        </Button>
      </CardContent>
    </Card>
  )
}
