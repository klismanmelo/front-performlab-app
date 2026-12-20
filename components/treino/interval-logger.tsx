"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { PauseIcon, PlayIcon, SkipForwardIcon, SquareIcon } from "lucide-react"

import { PageHeader } from "@/components/app/page-header"
import { WorkoutSavedDrawer } from "@/components/compartilhar/share-buttons"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { api, errorMessage } from "@/lib/api-client"
import {
  intervalBlocksLabel,
  intervalPhaseAt,
  intervalTimeline,
  intervalTotalSec,
  intervalWorkDone,
  roundsCompleted,
  type IntervalPhase,
} from "@/lib/intervals"
import type { IntervalForLogger } from "@/lib/services/intervals"
import { cn } from "@/lib/utils"

/*
 * Timer do treino intervalado no site: conta os tiros e os descansos, apita
 * nas trocas e, no fim (ou ao encerrar antes), salva a sessão com os tiros
 * feitos. O tempo sai do relógio (não de ticks), então não atrasa se a aba
 * ficar em segundo plano. No campo, o app do iPhone faz o mesmo sem internet.
 */

type Run = {
  /** Instante do "Começar" (ms). */
  startedAt: number
  /** Tempo parado somado (ms). */
  pausedMs: number
  pausedAt: number | null
  /** Segundos pulados (só descanso e preparação). */
  skippedSec: number
  endedAt: number | null
}

/** Segundos do protocolo já passados (sem as pausas, com o que foi pulado). */
function elapsedAt(r: Run, t: number) {
  const end = Math.min(t, r.endedAt ?? t)
  return (end - r.startedAt - r.pausedMs - (r.pausedAt ? end - r.pausedAt : 0)) / 1000 + r.skippedSec
}

const mmss = (sec: number) => {
  const s = Math.max(0, Math.ceil(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

function phaseLabel(ph: IntervalPhase) {
  if (ph.kind === "prep") return "Prepare-se"
  if (ph.kind === "work") return "Corre!"
  return "Descanso"
}

/** Bipe curto pelo WebAudio (agudo na troca, grave nos 3-2-1). */
function useBeeper() {
  const [beeper] = useState(() => {
    const ctx: { current: AudioContext | null } = { current: null }
    return {
      unlock() {
        if (!ctx.current) ctx.current = new AudioContext()
        void ctx.current.resume()
      },
      beep(freq: number, ms: number) {
        const c = ctx.current
      if (!c) return
      const osc = c.createOscillator()
      const gain = c.createGain()
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.25, c.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + ms / 1000)
      osc.connect(gain).connect(c.destination)
        osc.start()
        osc.stop(c.currentTime + ms / 1000)
      },
    }
  })
  return beeper
}

export function IntervalLogger({ data }: { data: IntervalForLogger }) {
  const router = useRouter()
  const p = data.protocol
  const timeline = useMemo(() => intervalTimeline(p), [p])
  const total = intervalTotalSec(p)
  const [run, setRun] = useState<Run | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [rpe, setRpe] = useState<number | null>(null)
  const [notes, setNotes] = useState("")
  const [saving, setSaving] = useState(false)
  const [savedId, setSavedId] = useState<string | null>(null)
  const beeper = useBeeper()
  const lastCue = useRef<string>("")

  const elapsed = run ? elapsedAt(run, now) : 0
  const state = intervalPhaseAt(timeline, elapsed)
  const running = run !== null && run.endedAt === null && run.pausedAt === null
  const finished = run?.endedAt != null

  // Relógio do timer. Quando o último tiro acaba, o treino termina sozinho.
  useEffect(() => {
    if (!running || !run) return
    const id = setInterval(() => {
      const t = Date.now()
      setNow(t)
      if (intervalPhaseAt(timeline, elapsedAt(run, t)).done) {
        beeper.beep(1320, 700)
        // Fim exato: quando o tempo do protocolo chegou ao total.
        setRun({ ...run, endedAt: run.startedAt + run.pausedMs + (total - run.skippedSec) * 1000 })
      }
    }, 200)
    return () => clearInterval(id)
  }, [running, run, timeline, total, beeper])

  // Tela acesa durante o treino.
  useEffect(() => {
    if (!running || !("wakeLock" in navigator)) return
    let lock: WakeLockSentinel | null = null
    navigator.wakeLock.request("screen").then((l) => (lock = l)).catch(() => {})
    return () => void lock?.release()
  }, [running])

  // Fim do treino e bipes (3-2-1 e troca de fase).
  useEffect(() => {
    if (!running || state.done) return
    const left = Math.ceil(state.remaining)
    const cue = `${state.index}:${left}`
    if (cue === lastCue.current) return
    const newPhase = lastCue.current !== "" && !lastCue.current.startsWith(`${state.index}:`)
    lastCue.current = cue
    if (newPhase) beeper.beep(1100, 400)
    else if (left <= 3 && left >= 1) beeper.beep(660, 150)
  }, [running, state, beeper])

  function start() {
    beeper.unlock()
    beeper.beep(1100, 120)
    lastCue.current = ""
    setNow(Date.now())
    setRun({ startedAt: Date.now(), pausedMs: 0, pausedAt: null, skippedSec: 0, endedAt: null })
  }

  function togglePause() {
    if (!run) return
    const t = Date.now()
    setNow(t)
    setRun(run.pausedAt ? { ...run, pausedMs: run.pausedMs + t - run.pausedAt, pausedAt: null } : { ...run, pausedAt: t })
  }

  function skipRest() {
    if (!run || state.phase.kind === "work") return
    setRun({ ...run, skippedSec: run.skippedSec + state.remaining })
  }

  function finish() {
    if (!run) return
    const t = Date.now()
    setNow(t)
    setRun({ ...run, pausedMs: run.pausedAt ? run.pausedMs + t - run.pausedAt : run.pausedMs, pausedAt: null, endedAt: t })
  }

  const work = run ? intervalWorkDone(timeline, elapsed) : []
  const rounds = roundsCompleted(p, work)

  async function save() {
    if (!run?.endedAt) return
    if (!work.length) {
      toast.add({ title: "Nenhum tiro feito", description: "Comece o timer antes de salvar.", type: "error" })
      return
    }
    if (!rpe) {
      toast.add({ title: "Escolha o RPE", description: "É o que calcula a carga do treino.", type: "error" })
      return
    }
    setSaving(true)
    try {
      const saved = await api<{ id: string }>("/intervals", {
        body: {
          protocol: p.slug,
          startedAt: new Date(run.startedAt).toISOString(),
          endedAt: new Date(run.endedAt).toISOString(),
          work,
          rounds,
          rpe,
          notes: notes.trim() || null,
        },
      })
      toast.add({ title: "Treino salvo", description: `${rounds} de ${p.rounds} rounds · RPE ${rpe}`, type: "success" })
      setSavedId(saved.id)
    } catch (error) {
      toast.add({ title: "Não foi possível salvar", description: errorMessage(error), type: "error" })
      setSaving(false)
    }
  }

  const ph = state.phase
  const next = timeline[state.index + 1]
  const tone = ph.kind === "work" ? "bg-primary text-primary-foreground" : ph.kind === "rest" ? "bg-sky-500/15" : "bg-muted"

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
      <PageHeader eyebrow={data.dateLabel} title={p.name} />
      <div className="grid gap-4 lg:grid-cols-[1fr_320px] lg:items-start">
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-bold">
              {p.rounds} rounds · {intervalBlocksLabel(p)}
            </CardTitle>
            <CardDescription>
              {data.planned ? `Planejado para hoje: ${data.planned}. ` : ""}
              {p.drill}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div
              className={cn("flex flex-col items-center gap-1 rounded-2xl px-4 py-8 text-center transition-colors", run && !finished ? tone : "bg-muted")}
              aria-live="polite"
            >
              {!run ? (
                <>
                  <p className="text-sm font-medium uppercase tracking-wide opacity-80">Pronto?</p>
                  <p className="font-heading text-6xl font-bold tabular-nums">{mmss(total)}</p>
                  <p className="text-sm opacity-80">{p.prepSec} s para chegar no cone antes do primeiro tiro</p>
                </>
              ) : finished ? (
                <>
                  <p className="text-sm font-medium uppercase tracking-wide opacity-80">Fim</p>
                  <p className="font-heading text-5xl font-bold tabular-nums">
                    {rounds}/{p.rounds}
                  </p>
                  <p className="text-sm opacity-80">rounds completos · {work.length} tiros</p>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold uppercase tracking-wide">
                    {phaseLabel(ph)}
                    {ph.round ? ` · round ${ph.round}/${p.rounds}` : ""}
                  </p>
                  <p className="font-heading text-8xl font-bold tabular-nums">{mmss(state.remaining)}</p>
                  <p className="text-sm opacity-80">
                    {next ? `Depois: ${next.kind === "work" ? `corre ${next.duration} s` : `descansa ${mmss(next.duration)}`}` : "Último tiro!"}
                    {run.pausedAt ? " · pausado" : ""}
                  </p>
                </>
              )}
            </div>

            {run && !finished && (
              <div className="flex gap-1" aria-hidden>
                {timeline.map((t, i) => (
                  <div
                    key={i}
                    style={{ flexGrow: t.duration }}
                    className={cn(
                      "h-2 rounded-full",
                      i < state.index ? "bg-primary" : i === state.index ? "bg-primary/60" : t.kind === "work" ? "bg-muted-foreground/40" : "bg-muted"
                    )}
                  />
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {!run ? (
                <Button size="lg" className="h-12 flex-1 text-base" onClick={start}>
                  <PlayIcon /> Começar
                </Button>
              ) : !finished ? (
                <>
                  <Button size="lg" variant="outline" className="h-12 flex-1" onClick={togglePause}>
                    {run.pausedAt ? <PlayIcon /> : <PauseIcon />} {run.pausedAt ? "Continuar" : "Pausar"}
                  </Button>
                  <Button size="lg" variant="outline" className="h-12 flex-1" onClick={skipRest} disabled={ph.kind === "work"}>
                    <SkipForwardIcon /> Pular descanso
                  </Button>
                  <Button size="lg" variant="ghost" className="h-12" onClick={finish}>
                    <SquareIcon /> Encerrar
                  </Button>
                </>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base font-bold">Ao finalizar</CardTitle>
            <CardDescription>
              {finished ? `${Math.max(1, Math.round((run!.endedAt! - run!.startedAt) / 60_000))} min de treino` : "Salve quando o timer acabar (ou ao encerrar antes)."}
            </CardDescription>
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
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="notas-intervalado">Notas</Label>
              <Textarea
                id="notas-intervalado"
                placeholder="Ex.: grama sintética, perna pesada no round 5"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
            <Button size="lg" className="h-12 text-base" onClick={save} disabled={!finished || saving}>
              {saving ? "Salvando…" : "Salvar treino"}
            </Button>
            <Button variant="ghost" render={<Link href="/treino?trocar=1" />} nativeButton={false}>
              Escolher outro treino
            </Button>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
