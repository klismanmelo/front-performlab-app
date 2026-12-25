"use client"

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CheckIcon, CloudCheckIcon, PauseIcon, PlayIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react"

import { PageHeader } from "@/components/app/page-header"
import { WorkoutSavedDrawer } from "@/components/compartilhar/share-buttons"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { Progress } from "@/components/ui/progress"
import { toast } from "@/components/ui/toast"
import { api, errorMessage } from "@/lib/api-client"
import { equipmentOptions } from "@/lib/constants"
import { formatNumber, parseDecimal } from "@/lib/format"
import type { LoggerExercise, SetField, WorkoutForLogger } from "@/lib/services/workouts"
import { cn } from "@/lib/utils"
import {
  clearWorkoutDraft,
  isDraftStale,
  IDLE_PAUSE_MINUTES,
  IDLE_PAUSE_MS,
  minutesAgoLabel,
  readWorkoutDraft,
  workoutDraftKey,
  workoutHref,
  writeWorkoutDraft,
  type WorkoutDraft,
} from "@/lib/workout-draft"
import { ResumeWorkoutBanner, useWorkoutDraft } from "./resume-workout-banner"
import { useStopwatch } from "./use-stopwatch"

/** `hintA`/`hintB`: valores da última vez, mostrados como placeholder no treino livre. */
type SetRow = { a: string; b: string; done: boolean; hintA?: string; hintB?: string }
type ExerciseEntry = LoggerExercise & { key: string; rows: SetRow[] }

const parseNum = (v: string) => parseDecimal(v) ?? 0

const sides: Record<string, "LEFT" | "RIGHT" | "BOTH"> = {
  E: "LEFT",
  D: "RIGHT",
  "E/D": "BOTH",
  ED: "BOTH",
  "D/E": "BOTH",
}

/** Converte o texto de um input no valor do campo da série. */
function fieldValue(field: SetField, text: string) {
  if (field === "side") return sides[text.trim().toUpperCase()] ?? null
  const n = parseDecimal(text)
  if (n === null) return null
  return field === "reps" || field === "durationSec" ? Math.round(n) : n
}

function toEntry(ex: LoggerExercise, i: number, free = false): ExerciseEntry {
  // No treino livre os campos começam vazios (a última vez vira dica), para não
  // salvar séries que não foram feitas.
  const rows = free
    ? ex.sets.map(([a, b]) => ({ a: "", b: ex.fields[1] === "side" ? b : "", done: false, hintA: a, hintB: b }))
    : ex.sets.map(([a, b]) => ({ a, b, done: false }))
  return { ...ex, key: `${ex.exerciseId}-${i}`, rows }
}

type NewTracking = "REPS_ONLY" | "REPS_LOAD" | "TIME"
const trackingOptions: { value: NewTracking; label: string }[] = [
  { value: "REPS_ONLY", label: "Repetições" },
  { value: "REPS_LOAD", label: "Reps + carga" },
  { value: "TIME", label: "Tempo (s)" },
]

/** Série que entra no registro: marcada como feita ou, no treino livre, preenchida. */
const counts = (row: SetRow, free: boolean) => row.done || (free && row.a.trim() !== "")

type Draft = WorkoutDraft<ExerciseEntry>

const noopSubscribe = () => () => {}

/**
 * Abre o registro do treino. Se este aparelho tem um rascunho do mesmo treino
 * (página recarregou com o celular bloqueado, por exemplo), continua dele.
 */
export function WorkoutLogger({
  workout,
  catalog,
}: {
  workout: WorkoutForLogger
  catalog: { id: string; name: string }[]
}) {
  const key = workoutDraftKey(workout)
  // O rascunho mora no localStorage: só existe depois da hidratação.
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false)
  const stored = useMemo(() => (hydrated ? readWorkoutDraft<ExerciseEntry>() : null), [hydrated])
  const stale = useMemo(() => isDraftStale(stored), [stored])
  const [choice, setChoice] = useState<"auto" | "resume" | "fresh">("auto")
  const [round, setRound] = useState(0)

  const sameWorkout = stored?.key === key ? stored : null
  const askFirst = !!sameWorkout && stale
  const initial =
    choice === "fresh" ? null : choice === "resume" || (sameWorkout && !askFirst) ? sameWorkout : null

  return (
    <>
      <WorkoutSession
        key={`${initial ? "rascunho" : "novo"}-${round}`}
        workout={workout}
        catalog={catalog}
        initial={initial}
        onDiscard={() => {
          clearWorkoutDraft()
          setChoice("fresh")
          setRound((r) => r + 1)
        }}
      />

      {/* Rascunho antigo (mais de 12 h): pergunta antes de continuar */}
      <AlertDialog open={askFirst && choice === "auto"}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Continuar o treino anterior?</AlertDialogTitle>
            <AlertDialogDescription>
              Você começou {sameWorkout?.label} {sameWorkout ? minutesAgoLabel(sameWorkout.savedAt) : ""} e não finalizou
              ({sameWorkout?.progress.done}/{sameWorkout?.progress.total} séries).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                clearWorkoutDraft()
                setChoice("fresh")
              }}
            >
              Começar do zero
            </AlertDialogCancel>
            <AlertDialogAction onClick={() => setChoice("resume")}>Continuar de onde parei</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function WorkoutSession({
  workout,
  catalog,
  initial,
  onDiscard,
}: {
  workout: WorkoutForLogger
  catalog: { id: string; name: string }[]
  initial: Draft | null
  onDiscard: () => void
}) {
  const router = useRouter()
  const timer = useStopwatch(initial?.timer)
  const [entries, setEntries] = useState<ExerciseEntry[]>(
    () => initial?.entries ?? workout.exercises.map((ex, i) => toEntry(ex, i))
  )
  const [rpe, setRpe] = useState<number | null>(initial?.rpe ?? null)
  const [energy, setEnergy] = useState(initial?.energy ?? "")
  const [soreness, setSoreness] = useState(initial?.soreness ?? "")
  const [equipment, setEquipment] = useState(initial?.equipment ?? equipmentOptions[0])
  const [notes, setNotes] = useState(initial?.notes ?? "")
  const [adding, setAdding] = useState("")
  const [saving, setSaving] = useState(false)
  /** Sessão recém-salva: abre a gaveta de compartilhar. */
  const [savedId, setSavedId] = useState<string | null>(null)
  const free = !!workout.free
  const [title, setTitle] = useState(initial?.title ?? (free ? "" : workout.title))
  const [newTracking, setNewTracking] = useState<NewTracking>("REPS_ONLY")
  const [saveAsTemplate, setSaveAsTemplate] = useState(initial?.saveAsTemplate ?? false)
  const [manualMinutes, setManualMinutes] = useState(initial?.manualMinutes ?? "")
  /** Aviso de pausa por inatividade aberto. */
  const [idleNotice, setIdleNotice] = useState(initial?.idlePaused ?? false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [catalogList, setCatalogList] = useState(catalog)
  const [newName, setNewName] = useState<string | null>(null)

  const summary = useMemo(() => {
    let total = 0
    let done = 0
    let volume = 0
    for (const ex of entries) {
      for (const row of ex.rows) {
        total++
        if (counts(row, free)) {
          done++
          if (ex.countsVolume) volume += parseNum(row.a) * parseNum(row.b)
        }
      }
    }
    return { total, done, volume }
  }, [entries, free])

  const draftKey = workoutDraftKey(workout)
  const savedAt = useWorkoutDraft()?.key === draftKey
  /** Última alteração do atleta; `null` = nada feito ainda. */
  const lastActivity = useRef<number | null>(initial?.lastActivityAt ?? null)
  const { startedAt, firstStartedAt, accumulated } = timer.state
  const fields = { entries, rpe, energy, soreness, equipment, notes, title, manualMinutes, saveAsTemplate }
  const signature = JSON.stringify(fields)
  const timerSignature = `${startedAt}|${firstStartedAt}|${accumulated}|${idleNotice}`
  const [initialSignature] = useState(() => [signature, timerSignature] as const)
  const lastSignature = useRef(initialSignature)

  // Rascunho: salva a cada alteração (séries, exercícios, campos do fim, cronômetro).
  useEffect(() => {
    const [prevFields, prevTimer] = lastSignature.current
    if (prevFields === signature && prevTimer === timerSignature) return
    const now = Date.now()
    // Conta como atividade: mexer nos dados ou (re)iniciar o cronômetro. A pausa
    // automática e fechar o aviso não contam.
    const resumed = startedAt !== null && !prevTimer.startsWith(`${startedAt}|`)
    if (prevFields !== signature || resumed) lastActivity.current = now
    lastSignature.current = [signature, timerSignature]
    // Nada feito ainda (só abriu a tela): não cria rascunho.
    if (lastActivity.current === null && firstStartedAt === null) return
    if (saving) return
    const draft: Draft = {
      v: 1,
      key: draftKey,
      href: workoutHref(workout),
      label: title.trim() || (free ? "Treino personalizado" : workout.title),
      timer: { startedAt, firstStartedAt, accumulated },
      ...fields,
      lastActivityAt: lastActivity.current ?? now,
      idlePaused: idleNotice,
      savedAt: now,
      progress: { done: summary.done, total: summary.total },
    }
    writeWorkoutDraft(draft)
    // `fields` muda junto com `signature`; o resto é lido no momento de salvar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, timerSignature])

  // Pausa automática: N min sem alteração com o cronômetro rodando.
  const pauseAt = useRef(timer.pause)
  useEffect(() => {
    pauseAt.current = timer.pause
  })
  useEffect(() => {
    if (startedAt === null) return
    function check() {
      const last = Math.max(lastActivity.current ?? 0, startedAt ?? 0)
      if (Date.now() - last < IDLE_PAUSE_MS) return
      // Pausa no momento em que ficou inativo, não agora: o tempo com o celular
      // bloqueado depois disso não entra na duração.
      pauseAt.current(last + IDLE_PAUSE_MS)
      setIdleNotice(true)
      try {
        navigator.vibrate?.([200, 100, 200])
      } catch {
        // sem vibração
      }
    }
    check()
    const id = setInterval(check, 15_000)
    const onVisible = () => document.visibilityState === "visible" && check()
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      clearInterval(id)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [startedAt])

  // Avisa uma vez que o treino voltou do rascunho.
  const announced = useRef(false)
  useEffect(() => {
    if (!initial || announced.current) return
    announced.current = true
    toast.add({
      title: "Treino recuperado",
      description: `Continuando de onde parou · ${initial.progress.done}/${initial.progress.total} séries`,
      type: "success",
    })
  }, [initial])

  function resumeFromIdle() {
    setIdleNotice(false)
    timer.start()
  }

  function goToFinish() {
    setIdleNotice(false)
    document.getElementById("finalizar")?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  function updateRow(key: string, index: number, patch: Partial<SetRow>) {
    setEntries((prev) =>
      prev.map((ex) =>
        ex.key === key ? { ...ex, rows: ex.rows.map((row, i) => (i === index ? { ...row, ...patch } : row)) } : ex
      )
    )
  }

  function addRow(key: string) {
    setEntries((prev) =>
      prev.map((ex) => {
        if (ex.key !== key) return ex
        const last = ex.rows.at(-1) ?? { a: "", b: "", done: false }
        return { ...ex, rows: [...ex.rows, { ...last, done: false }] }
      })
    )
  }

  async function addExercise(id: string) {
    if (!id) return
    setAdding(id)
    try {
      const exercise = await api<LoggerExercise>(`/exercises/${id}`)
      setEntries((prev) => [...prev, toEntry(exercise, prev.length, free)])
    } catch (error) {
      toast.add({ title: "Não deu para adicionar", description: errorMessage(error), type: "error" })
    } finally {
      setAdding("")
    }
  }

  async function createAndAdd() {
    const name = newName?.trim()
    if (!name) return
    setAdding("new")
    try {
      const created = await api<{ id: string; name: string }>("/exercises", { body: { name, tracking: newTracking } })
      setCatalogList((prev) =>
        prev.some((e) => e.id === created.id)
          ? prev
          : [...prev, created].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
      )
      setNewName(null)
      setAdding("")
      await addExercise(created.id)
    } catch (error) {
      toast.add({ title: "Não deu para criar", description: errorMessage(error), type: "error" })
      setAdding("")
    }
  }

  function removeExercise(key: string) {
    setEntries((prev) => prev.filter((ex) => ex.key !== key))
  }

  async function finish() {
    timer.pause()
    setIdleNotice(false)
    setSaving(true)
    try {
      const exercises = entries.map((ex) => ({
        exerciseId: ex.exerciseId,
        sets: ex.rows
          .filter((row) => counts(row, free))
          .map((row) => ({
            [ex.fields[0]]: fieldValue(ex.fields[0], row.a),
            [ex.fields[1]]: fieldValue(ex.fields[1], row.b),
          })),
      }))
      const typed = parseDecimal(manualMinutes)
      const minutes = typed ? Math.round(typed) : Math.round(timer.seconds / 60)
      const saved = await api<{ id: string; strava: { linked: boolean; code?: string } | null }>("/sessions", {
        body: {
          startedAt: timer.firstStartedAt ? new Date(timer.firstStartedAt).toISOString() : null,
          plannedSessionId: workout.plannedSessionId,
          templateId: workout.templateId,
          kind: "GYM",
          title: title.trim() || workout.title,
          durationMin: minutes > 0 ? minutes : null,
          rpe,
          energy: parseDecimal(energy),
          soreness: parseDecimal(soreness),
          equipment: equipment === equipmentOptions[0] ? [] : [equipment],
          notes: notes.trim() || null,
          exercises,
        },
      })
      let templateNote = ""
      if (free && saveAsTemplate) {
        const used = entries
          .map((ex) => {
            const rows = ex.rows.filter((row) => counts(row, free))
            const first = rows[0] ? fieldValue(ex.fields[0], rows[0].a) : null
            return {
              exerciseId: ex.exerciseId,
              sets: rows.length,
              reps: ex.fields[0] === "reps" && typeof first === "number" ? first : null,
              seconds: ex.fields[0] === "durationSec" && typeof first === "number" ? first : null,
            }
          })
          .filter((e) => e.sets > 0)
        if (used.length) {
          try {
            await api("/templates", { body: { name: title.trim() || workout.title, exercises: used } })
            templateNote = " · salvo em Meus treinos"
          } catch (error) {
            toast.add({ title: "Treino salvo, mas o modelo não", description: errorMessage(error), type: "error" })
          }
        }
      }
      toast.add({
        title: "Treino salvo",
        description: `${summary.done}/${summary.total} séries · ${formatNumber(summary.volume)} kg · ${minutes > 0 ? `${minutes} min` : timer.label}${rpe ? ` · RPE ${rpe}` : ""}${saved.strava?.linked ? ` · ligado ao Strava (${saved.strava.code})` : ""}${templateNote}`,
        type: "success",
      })
      clearWorkoutDraft()
      // Antes de voltar ao Painel, oferece o adesivo do treino para o Stories.
      setSavedId(saved.id)
    } catch (error) {
      toast.add({ title: "Não foi possível salvar", description: errorMessage(error), type: "error" })
      setSaving(false)
    }
  }

  const started = timer.running || timer.seconds > 0
  const plannedWorkout = workout
  const status = timer.running ? "Em andamento" : started ? "Pausado" : "Pronto para começar"

  return (
    <>
      {savedId && (
        <WorkoutSavedDrawer
          sessionId={savedId}
          onDone={() => {
            router.push("/")
            router.refresh()
          }}
        />
      )}
      <ResumeWorkoutBanner
        excludeKey={draftKey}
        note="Se registrar este treino, o outro em andamento será substituído."
        className="mb-4"
      />
      <PageHeader eyebrow={plannedWorkout.dateLabel} title={free ? title || "Treino personalizado" : plannedWorkout.title} className="md:hidden" />
      {free && (
        <div className="mb-3 flex flex-col gap-2 md:hidden">
          <Label htmlFor="nome-treino-m">Nome do treino</Label>
          <Input
            id="nome-treino-m"
            placeholder="Ex.: Funcional circuito"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-11 text-base"
          />
          <p className="text-xs text-muted-foreground">{plannedWorkout.subtitle}</p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_320px] lg:items-start">
        <div className="flex flex-col gap-4">
          {/* Cabeçalho do treino + cronômetro */}
          <Card className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 bg-card/95 backdrop-blur md:static md:bg-card">
            <CardContent className="flex flex-col gap-4">
              <div className="hidden md:block">
                <p className="eyebrow text-muted-foreground">
                  {plannedWorkout.dateLabel}
                </p>
                {free ? (
                  <Input
                    aria-label="Nome do treino"
                    placeholder="Nome do treino (ex.: Funcional circuito)"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="mt-1 h-12 font-heading text-2xl font-bold md:text-3xl"
                  />
                ) : (
                  <h1 className="mt-1 text-3xl font-bold">{plannedWorkout.title}</h1>
                )}
                <p className="mt-1 text-sm text-muted-foreground">
                  {status} · {plannedWorkout.subtitle}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    Duração
                    {started && !timer.running && (
                      <span className="rounded-full bg-warning/15 px-1.5 py-0.5 text-2xs font-semibold text-warning">
                        Pausado
                      </span>
                    )}
                  </p>
                  <p
                    className={cn(
                      "metric text-4xl",
                      started && !timer.running && "text-muted-foreground"
                    )}
                  >
                    {timer.label}
                  </p>
                  {savedAt && (
                    <p className="mt-0.5 flex items-center gap-1 text-2xs text-muted-foreground" aria-live="polite">
                      <CloudCheckIcon className="size-3.5" /> Salvo neste aparelho
                    </p>
                  )}
                </div>
                <div className="ml-auto flex items-center gap-2 md:ml-4">
                  <div className="text-right text-xs text-muted-foreground md:hidden">
                    <p className="font-semibold whitespace-nowrap text-foreground tabular-nums">
                      {summary.done}/{summary.total} séries
                    </p>
                    <p className="tabular-nums">{formatNumber(summary.volume)} kg</p>
                  </div>
                  {timer.running ? (
                    <Button size="lg" variant="secondary" className="h-11 px-4 text-base" onClick={() => timer.pause()}>
                      <PauseIcon /> Pausar
                    </Button>
                  ) : (
                    <Button size="lg" className="h-11 px-4 text-base font-semibold" onClick={timer.start}>
                      <PlayIcon className="fill-current" /> {started ? "Retomar" : "Iniciar"}
                    </Button>
                  )}
                </div>
              </div>
              <Progress
                value={summary.total ? (summary.done / summary.total) * 100 : 0}
                aria-label="Séries feitas"
                className="[&_[data-slot=progress-track]]:h-1.5"
              />
            </CardContent>
          </Card>

          {entries.map((ex) => (
            <ExerciseCard
              key={ex.key}
              exercise={ex}
              rows={ex.rows}
              onChange={(i, patch) => updateRow(ex.key, i, patch)}
              onAdd={() => addRow(ex.key)}
              onRemove={() => removeExercise(ex.key)}
            />
          ))}

          <div className="flex flex-col gap-2 rounded-xl border border-dashed p-3">
            <Label htmlFor="add-exercise" className="flex items-center gap-1.5 text-muted-foreground">
              <PlusIcon className="size-4" /> Adicionar exercício
            </Label>
            <NativeSelect
              id="add-exercise"
              value={adding}
              disabled={!!adding}
              onChange={(e) => (e.target.value === "__new" ? setNewName("") : addExercise(e.target.value))}
              className="w-full [&_select]:h-11 [&_select]:text-base md:[&_select]:text-sm"
            >
              <NativeSelectOption value="">Escolha na biblioteca…</NativeSelectOption>
              <NativeSelectOption value="__new">+ Criar exercício novo…</NativeSelectOption>
              {catalogList.map((ex) => (
                <NativeSelectOption key={ex.id} value={ex.id}>
                  {ex.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            {newName === null && (
              <Button variant="outline" className="h-auto min-h-11 w-full border-dashed py-2 whitespace-normal" onClick={() => setNewName("")}>
                <PlusIcon /> Não está na lista? Criar exercício com outro nome
              </Button>
            )}
            {newName !== null && (
              <div className="flex flex-wrap gap-2">
                <Input
                  autoFocus
                  aria-label="Nome do exercício novo"
                  placeholder="Ex.: Burpee, Kettlebell swing"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && createAndAdd()}
                  className="h-11 min-w-48 flex-1 text-base md:text-sm"
                />
                <NativeSelect
                  aria-label="Como medir"
                  value={newTracking}
                  onChange={(e) => setNewTracking(e.target.value as NewTracking)}
                  className="[&_select]:h-11"
                >
                  {trackingOptions.map((o) => (
                    <NativeSelectOption key={o.value} value={o.value}>
                      {o.label}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
                <Button className="h-11" onClick={createAndAdd} disabled={!newName.trim() || !!adding}>
                  Criar
                </Button>
                <Button variant="ghost" className="h-11" onClick={() => setNewName(null)}>
                  Cancelar
                </Button>
              </div>
            )}
            {free && (
              <p className="text-xs text-muted-foreground">
                Séries preenchidas já contam como feitas. No exercício novo, escolha se mede repetições, reps + carga ou tempo.
              </p>
            )}
          </div>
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
                <SummaryTile label="Volume" value={`${formatNumber(summary.volume)} kg`} />
                <SummaryTile label="FC média" value="— bpm" />
                <SummaryTile label="Calorias" value="— kcal" />
              </div>
              <p className="text-xs text-muted-foreground">
                FC e calorias chegam do Apple Watch ao sincronizar.
              </p>
            </CardContent>
          </Card>

          <Card id="finalizar" className="scroll-mt-40">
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

              <div className="flex flex-col gap-2">
                <Label htmlFor="duracao">Duração (min)</Label>
                <Input
                  id="duracao"
                  inputMode="numeric"
                  placeholder={timer.seconds >= 60 ? String(Math.round(timer.seconds / 60)) : "60"}
                  value={manualMinutes}
                  onChange={(e) => setManualMinutes(e.target.value)}
                  className="h-11 text-center"
                />
                <p className="text-xs text-muted-foreground">
                  Deixe vazio para usar o cronômetro. Preencha se está registrando depois do treino.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="energia">Energia (1–5)</Label>
                  <Input
                    id="energia"
                    inputMode="numeric"
                    placeholder="4"
                    value={energy}
                    onChange={(e) => setEnergy(e.target.value)}
                    className="h-11 text-center"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="dor">Dor muscular (0–10)</Label>
                  <Input
                    id="dor"
                    inputMode="numeric"
                    placeholder="2"
                    value={soreness}
                    onChange={(e) => setSoreness(e.target.value)}
                    className="h-11 text-center"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="equipamento">Equipamento</Label>
                <NativeSelect
                  id="equipamento"
                  value={equipment}
                  onChange={(e) => setEquipment(e.target.value)}
                  className="w-full [&_select]:h-11 [&_select]:text-base md:[&_select]:text-sm">
                  {equipmentOptions.map((opt) => (
                    <NativeSelectOption key={opt} value={opt}>
                      {opt}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="notas">Notas</Label>
                <Textarea
                  id="notas"
                  placeholder="Como se sentiu, dores, ajustes de carga…"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              {free && (
                <label className="flex items-start gap-3 rounded-lg border p-3 text-sm">
                  <input
                    type="checkbox"
                    checked={saveAsTemplate}
                    onChange={(e) => setSaveAsTemplate(e.target.checked)}
                    className="mt-0.5 size-4 accent-primary"
                  />
                  <span>
                    <span className="font-medium">Salvar como meu treino</span>
                    <span className="block text-xs text-muted-foreground">
                      Aparece em &quot;Qual treino hoje?&quot; para repetir com os mesmos exercícios
                    </span>
                  </span>
                </label>
              )}

              <Button size="lg" className="h-12 text-base font-semibold" onClick={finish} disabled={saving}>
                <CheckIcon /> {saving ? "Salvando…" : "Finalizar treino"}
              </Button>
              <div className="flex justify-center gap-1">
                <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/treino?trocar=1" />}>
                  Trocar de treino
                </Button>
                {savedAt && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => setConfirmDiscard(true)}
                  >
                    <Trash2Icon /> Descartar registro
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Pausa automática por inatividade */}
      <AlertDialog open={idleNotice} onOpenChange={(open) => !open && setIdleNotice(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-warning/15 text-warning">
              <PauseIcon />
            </AlertDialogMedia>
            <AlertDialogTitle>Treino pausado</AlertDialogTitle>
            <AlertDialogDescription>
              Ficou {IDLE_PAUSE_MINUTES} min sem registrar séries, carga ou repetições, então o cronômetro parou em{" "}
              <strong className="text-foreground tabular-nums">{timer.label}</strong>. Ainda está treinando?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={goToFinish}>Já terminei, finalizar</AlertDialogCancel>
            <AlertDialogAction onClick={resumeFromIdle}>
              <PlayIcon className="fill-current" /> Continuar treino
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Descartar este registro?</AlertDialogTitle>
            <AlertDialogDescription>
              As {summary.done} séries e o tempo de {timer.label} serão apagados deste aparelho. Isso não dá para desfazer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Manter</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={onDiscard}>
              Descartar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function SummaryTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted/60 p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="metric text-xl">{value}</p>
    </div>
  )
}

function ExerciseCard({
  exercise,
  rows,
  onChange,
  onAdd,
  onRemove,
}: {
  exercise: ExerciseEntry
  rows: SetRow[]
  onChange: (index: number, patch: Partial<SetRow>) => void
  onAdd: () => void
  onRemove: () => void
}) {
  const allDone = rows.every((r) => r.done)
  return (
    <Card className={cn(allDone && "ring-primary/40")}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base font-bold">
          <span className="min-w-0 flex-1 truncate">{exercise.name}</span>
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Tirar ${exercise.name} do treino`}
            className="relative grid size-8 shrink-0 place-items-center rounded-md after:absolute after:-inset-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <XIcon className="size-4" />
          </button>
        </CardTitle>
        <CardDescription className="flex flex-col gap-0.5 text-xs md:flex-row md:justify-between">
          <span>{exercise.last}</span>
          <span className="md:order-first md:hidden">{exercise.target}</span>
        </CardDescription>
        <p className="col-start-2 row-span-2 row-start-1 hidden self-start text-xs text-muted-foreground md:block">
          {exercise.target}
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <div className="grid grid-cols-[3rem_1fr_1fr_2.75rem] gap-2 eyebrow text-muted-foreground">
          <span>Série</span>
          <span className="truncate">{exercise.columns[0]}</span>
          <span className="truncate">{exercise.columns[1]}</span>
          <span className="text-center">Feito</span>
        </div>
        {rows.map((row, i) => (
          <div key={i} className="grid grid-cols-[3rem_1fr_1fr_2.75rem] items-center gap-2">
            <span className="font-heading font-semibold tabular-nums">{i + 1}</span>
            <Input
              aria-label={`${exercise.columns[0]} série ${i + 1}`}
              value={row.a}
              placeholder={row.hintA}
              inputMode="decimal"
              onChange={(e) => onChange(i, { a: e.target.value })}
              className={cn("h-11 text-center tabular-nums", row.done && "border-primary/30 text-primary")}
            />
            <Input
              aria-label={`${exercise.columns[1]} série ${i + 1}`}
              value={row.b}
              placeholder={row.hintB}
              inputMode={exercise.fields[1] === "side" ? "text" : "decimal"}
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
        <Button variant="outline" className="mt-1 h-10 w-fit border-dashed" onClick={onAdd}>
          <PlusIcon /> Adicionar série
        </Button>
      </CardContent>
    </Card>
  )
}
