"use client"

import { useState } from "react"

import { cn } from "@/lib/utils"

const DAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"]

type Slot = { title: string; note: string; kind: "game" | "after" | "before" | "free" | "rest" }

/** Treinos livres, na ordem em que entram nos dias sem restrição. */
const FREE: Omit<Slot, "kind">[] = [
  { title: "Pernas pesadas + potência", note: "Longe do jogo: dia de carga alta" },
  { title: "Corrida: tiros curtos", note: "Condicionamento para o futebol" },
  { title: "Natação ou pedal leve", note: "Cardio sem impacto" },
  { title: "Corpo inteiro", note: "Força para manter o shape" },
]

/**
 * Exemplo das regras do Prime Atleta para a landing page: o futebol manda na
 * semana, nada de perna pesada nas 48 h antes do jogo e, no dia seguinte, só
 * superiores ou recuperação ativa.
 */
function plan(games: Set<number>): Slot[] {
  const freeQueue = [...FREE]
  let restUsed = false
  return DAYS.map((_, i) => {
    if (games.has(i)) return { title: "Jogo", note: "Plano de água e veredito do dia", kind: "game" }
    const prev = (i + 6) % 7
    const next1 = (i + 1) % 7
    const next2 = (i + 2) % 7
    if (games.has(prev)) return { title: "Superiores + yoga", note: "Dia seguinte ao jogo", kind: "after" }
    if (games.has(next1) || games.has(next2))
      return { title: "Superiores + core", note: "Sem perna pesada: jogo em até 48 h", kind: "before" }
    if (i === 6 && !restUsed) {
      restUsed = true
      return { title: "Descanso", note: "Caminhada ou mobilidade", kind: "rest" }
    }
    const next = freeQueue.shift()
    if (!next) return { title: "Descanso", note: "Caminhada ou mobilidade", kind: "rest" }
    return { ...next, kind: "free" }
  })
}

const KIND_STYLE: Record<Slot["kind"], string> = {
  game: "border-football/60 bg-football/15",
  after: "border-recovery/40 bg-recovery/10",
  before: "border-warning/40 bg-warning/10",
  free: "border-primary/30 bg-primary/10",
  rest: "border-border bg-muted/40",
}

const KIND_DOT: Record<Slot["kind"], string> = {
  game: "bg-football",
  after: "bg-recovery",
  before: "bg-warning",
  free: "bg-primary",
  rest: "bg-muted-foreground",
}

export function WeekPlanner() {
  const [games, setGames] = useState<Set<number>>(() => new Set([1, 3]))
  const slots = plan(games)

  function toggle(i: number) {
    setGames((prev) => {
      const next = new Set(prev)
      if (next.has(i)) next.delete(i)
      else if (next.size < 3) next.add(i)
      return next
    })
  }

  return (
    <div className="rounded-3xl border bg-card/70 p-5 backdrop-blur sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Toque nos dias em que você tem jogo <span className="text-foreground">(até 3)</span>:
        </p>
        <div className="flex gap-1.5">
          {DAYS.map((d, i) => (
            <button
              key={d}
              type="button"
              onClick={() => toggle(i)}
              aria-pressed={games.has(i)}
              className={cn(
                "grid size-10 place-items-center rounded-full border text-xs font-semibold transition-all",
                games.has(i)
                  ? "scale-105 border-football bg-football text-background shadow-[0_0_20px_-2px_var(--football)]"
                  : "text-muted-foreground hover:border-foreground/40 hover:text-foreground"
              )}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-7">
        {slots.map((s, i) => (
          <div
            key={`${i}-${s.title}`}
            className={cn(
              "landing-pop flex items-center gap-3 rounded-2xl border p-3 sm:min-h-36 sm:flex-col sm:items-start sm:justify-between",
              KIND_STYLE[s.kind]
            )}
          >
            <div className="w-10 shrink-0 text-xs font-semibold tracking-widest text-muted-foreground uppercase sm:w-auto">
              {DAYS[i]}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-heading text-sm leading-tight font-semibold">
                <span className={cn("size-1.5 shrink-0 rounded-full", KIND_DOT[s.kind])} />
                {s.title}
              </div>
              <div className="mt-1 text-xs leading-snug text-muted-foreground">{s.note}</div>
            </div>
          </div>
        ))}
      </div>

      <p className="mt-4 text-xs text-muted-foreground">
        Exemplo das regras. No app, o plano usa os seus treinos, o seu histórico e a sua prontidão do dia.
      </p>
    </div>
  )
}
