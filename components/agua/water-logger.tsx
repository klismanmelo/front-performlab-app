"use client"

import { useEffect, useRef, useState } from "react"
import { ChevronDownIcon, MinusIcon, PlusIcon, TriangleAlertIcon, Undo2Icon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { toast } from "@/components/ui/toast"
import { cn } from "@/lib/utils"
import { formatLiters, formatMl, WATER_MAX_ML, WATER_MIN_ML, WATER_PRESETS, type WaterEntry } from "@/lib/water"
import { addWater, removeWater, useWater, waterView, type WaterState } from "@/lib/water-store"
import { WaterGoalIcon } from "./water-goal-icon"

const CUSTOM_KEY = "prime-atleta:agua:outro"
const UNDO_MS = 6000
const STEP = 50

const timeFormat = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })

function onError(message: string) {
  toast.add({ title: "Não deu para salvar a água", description: message, type: "error" })
}

/** Número grande, barra e status da meta de hoje. */
export function WaterProgress({ water, className }: { water: WaterState; className?: string }) {
  const v = waterView(water)
  const extra = water.gameDay ? "dia de jogo" : water.trainingDay ? "dia de treino" : null
  return (
    <div className={cn("flex flex-col gap-2.5", className)}>
      <div className="flex items-end justify-between gap-3">
        <p className={cn("font-heading text-4xl font-bold tabular-nums", v.reached && "text-success")}>
          {formatLiters(v.totalMl)}
          <span className="ml-1 text-lg font-semibold text-muted-foreground">/ {formatLiters(water.goal)} L</span>
        </p>
        <p className="flex items-center gap-1.5 pb-1 text-sm text-muted-foreground" aria-live="polite">
          {v.reached ? (
            <>
              <WaterGoalIcon className="size-4" />
              <span className="font-medium text-success">Meta batida</span>
            </>
          ) : v.totalMl === 0 ? (
            "Nada hoje ainda"
          ) : (
            `Faltam ${formatMl(v.missingMl)}`
          )}
        </p>
      </div>
      <Progress
        value={v.pct}
        aria-label="Água de hoje em relação à meta"
        className={cn(
          "[&_[data-slot=progress-track]]:h-2.5",
          v.reached ? "[&_[data-slot=progress-indicator]]:bg-success" : "[&_[data-slot=progress-indicator]]:bg-sky-400"
        )}
      />
      {extra && !v.reached && (
        <p className="flex items-start gap-2 rounded-lg border border-amber-400/40 bg-amber-400/10 p-2.5 text-xs text-amber-200">
          <TriangleAlertIcon className="mt-px size-3.5 shrink-0 text-amber-400" />
          Meta maior hoje por ser {extra}.
        </p>
      )}
    </div>
  )
}

/**
 * Registro rápido: um toque por copo, "desfazer" logo abaixo e a lista de hoje.
 * Pensado para 5 a 20 toques por dia no celular: botões grandes, sem confirmação.
 */
export function WaterLogger({ className }: { className?: string }) {
  const water = useWater()
  const v = waterView(water)
  const [custom, setCustom] = useState<number | null>(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(300)
  const [last, setLast] = useState<WaterEntry | null>(null)
  const [showList, setShowList] = useState(false)
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const saved = Number(window.localStorage.getItem(CUSTOM_KEY))
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage só existe no navegador
    if (saved >= WATER_MIN_ML && saved <= WATER_MAX_ML) setCustom(saved)
  }, [])

  useEffect(() => () => {
    if (undoTimer.current) clearTimeout(undoTimer.current)
  }, [])

  // O "desfazer" some se o registro sair da lista (apagado em outro lugar).
  const lastVisible = last && water.entries.some((e) => e.id === last.id) ? last : null

  function log(ml: number) {
    const entry = addWater(ml, onError)
    navigator.vibrate?.(10)
    setLast(entry)
    if (undoTimer.current) clearTimeout(undoTimer.current)
    undoTimer.current = setTimeout(() => setLast(null), UNDO_MS)
  }

  function undo() {
    if (!lastVisible) return
    removeWater(lastVisible.id, onError)
    setLast(null)
  }

  function logCustom() {
    const ml = Math.min(WATER_MAX_ML, Math.max(WATER_MIN_ML, Math.round(draft)))
    log(ml)
    if (!(WATER_PRESETS as readonly number[]).includes(ml)) {
      setCustom(ml)
      window.localStorage.setItem(CUSTOM_KEY, String(ml))
    }
    setEditing(false)
  }

  const chips = [...WATER_PRESETS, ...(custom && !(WATER_PRESETS as readonly number[]).includes(custom) ? [custom] : [])]
  const entries = [...water.entries].reverse()
  const disabled = water.status !== "ready"

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className={cn("grid gap-2", chips.length === 4 ? "grid-cols-5" : "grid-cols-4")}>
        {chips.map((ml) => (
          <button
            key={ml}
            type="button"
            disabled={disabled}
            onClick={() => log(ml)}
            aria-label={`Registrar ${ml} mL`}
            className="flex h-16 flex-col items-center justify-center rounded-xl border border-sky-400/30 bg-sky-400/10 text-sky-100 transition-[transform,background-color] select-none hover:bg-sky-400/20 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:scale-95 active:bg-sky-400/30 disabled:opacity-50 motion-reduce:transition-none"
          >
            <span className="font-heading text-lg leading-none font-bold tabular-nums">+{ml}</span>
            <span className="mt-1 text-[11px] text-sky-200/70">mL</span>
          </button>
        ))}
        <button
          type="button"
          disabled={disabled}
          onClick={() => setEditing((e) => !e)}
          aria-expanded={editing}
          className={cn(
            "flex h-16 flex-col items-center justify-center rounded-xl border text-muted-foreground transition-colors select-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50",
            editing && "bg-muted text-foreground"
          )}
        >
          <span className="text-sm leading-none font-semibold">Outro</span>
          <span className="mt-1 text-[11px]">valor</span>
        </button>
      </div>

      {editing && (
        <div className="flex items-center gap-2 rounded-xl border p-2">
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            aria-label={`Menos ${STEP} mL`}
            onClick={() => setDraft((d) => Math.max(WATER_MIN_ML, d - STEP))}
          >
            <MinusIcon />
          </Button>
          <label className="flex min-w-0 flex-1 items-baseline justify-center gap-1">
            <span className="sr-only">Quantidade em mL</span>
            <input
              type="number"
              inputMode="numeric"
              min={WATER_MIN_ML}
              max={WATER_MAX_ML}
              step={STEP}
              value={Number.isNaN(draft) ? "" : draft}
              onChange={(e) => setDraft(e.target.valueAsNumber)}
              onKeyDown={(e) => e.key === "Enter" && draft >= WATER_MIN_ML && logCustom()}
              className="w-20 bg-transparent text-center font-heading text-2xl font-bold tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="text-sm text-muted-foreground">mL</span>
          </label>
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            aria-label={`Mais ${STEP} mL`}
            onClick={() => setDraft((d) => Math.min(WATER_MAX_ML, (d || 0) + STEP))}
          >
            <PlusIcon />
          </Button>
          <Button
            type="button"
            className="h-9 px-4"
            disabled={!(draft >= WATER_MIN_ML && draft <= WATER_MAX_ML)}
            onClick={logCustom}
          >
            Registrar
          </Button>
        </div>
      )}

      <div className="flex min-h-9 items-center justify-between gap-2" aria-live="polite">
        {lastVisible ? (
          <>
            <span className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">+{lastVisible.ml} mL</span> registrado
            </span>
            <Button type="button" variant="ghost" size="sm" className="h-9 px-3" onClick={undo}>
              <Undo2Icon />
              Desfazer
            </Button>
          </>
        ) : entries.length ? (
          <button
            type="button"
            onClick={() => setShowList((s) => !s)}
            aria-expanded={showList}
            className="-ml-1 flex h-9 items-center gap-1 rounded-md px-1 text-sm text-muted-foreground hover:text-foreground"
          >
            {entries.length} {entries.length === 1 ? "registro" : "registros"} hoje · último às{" "}
            {timeFormat.format(new Date(entries[0].at))}
            <ChevronDownIcon className={cn("size-4 transition-transform", showList && "rotate-180")} />
          </button>
        ) : (
          <span className="text-sm text-muted-foreground">Toque a cada copo ou garrafa que beber.</span>
        )}
      </div>

      {showList && entries.length > 0 && (
        <ul className="-mt-1 flex max-h-56 flex-col divide-y overflow-y-auto rounded-xl border">
          {entries.map((e) => (
            <li key={e.id} className="flex items-center gap-3 py-1 pr-1 pl-3 text-sm">
              <span className="w-12 text-muted-foreground tabular-nums">{timeFormat.format(new Date(e.at))}</span>
              <span className="flex-1 font-medium tabular-nums">{e.ml} mL</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                aria-label={`Apagar ${e.ml} mL das ${timeFormat.format(new Date(e.at))}`}
                onClick={() => removeWater(e.id, onError)}
              >
                <XIcon />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {v.healthAhead && (
        <p className="text-xs text-muted-foreground">
          O app Saúde tem {formatMl(water.healthMl!)} hoje
          {v.appMl > 0 ? ` e aqui ${formatMl(v.appMl)}` : ""}. Para não contar a mesma água duas vezes, vale o maior.
        </p>
      )}
    </div>
  )
}
