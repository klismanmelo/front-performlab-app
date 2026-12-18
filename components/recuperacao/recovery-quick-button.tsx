"use client"

import { useCallback, useEffect, useState } from "react"
import { CheckIcon, LeafIcon } from "lucide-react"

import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Progress } from "@/components/ui/progress"
import { formatMinutes } from "@/lib/active-recovery"
import { api } from "@/lib/api-client"
import type { ClientActiveRecovery } from "@/lib/services/dashboard"
import { cn } from "@/lib/utils"
import { MobilityLogger, MobilityRemoveButton, RECOVERY_CHANGED } from "./mobility-logger"

/** Anel de progresso pequeno com a folha no meio (como o da água). */
function RecoveryRing({ pct, reached }: { pct: number; reached: boolean }) {
  const r = 13
  const c = 2 * Math.PI * r
  return (
    <span className="relative grid size-8 shrink-0 place-items-center" aria-hidden>
      <svg viewBox="0 0 32 32" className="absolute inset-0 -rotate-90">
        <circle cx="16" cy="16" r={r} fill="none" strokeWidth="3" className="stroke-muted" />
        <circle
          cx="16"
          cy="16"
          r={r}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct / 100)}
          className={cn(
            "transition-[stroke-dashoffset] duration-500 motion-reduce:transition-none",
            reached ? "stroke-success" : "stroke-emerald-400"
          )}
        />
      </svg>
      {reached ? <CheckIcon className="size-3.5 text-success" /> : <LeafIcon className="size-3.5 text-emerald-400" />}
    </span>
  )
}

/**
 * Atalho de recuperação ativa na barra lateral (iPad/computador), logo abaixo
 * da água: minutos da semana contra a meta e, num toque, a gaveta de registro.
 */
export function RecoveryQuickButton() {
  const [data, setData] = useState<ClientActiveRecovery | null>(null)
  const [open, setOpen] = useState(false)

  const load = useCallback(() => {
    api<ClientActiveRecovery>("/active-recovery")
      .then(setData)
      .catch(() => {})
  }, [])

  useEffect(() => {
    load()
    window.addEventListener(RECOVERY_CHANGED, load)
    return () => window.removeEventListener(RECOVERY_CHANGED, load)
  }, [load])

  const pct = data ? Math.min(100, (data.doneMin / data.goalMin) * 100) : 0
  const label = data
    ? `Recuperação ativa: ${data.doneMin} de ${data.goalMin} minutos na semana${data.reached ? ", meta batida" : ""}. Registrar`
    : "Registrar recuperação ativa"

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <button
        type="button"
        onClick={() => {
          setOpen(true)
          load()
        }}
        aria-label={label}
        title="Recuperação"
        className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground sidebar-collapsed:justify-center sidebar-collapsed:px-0"
      >
        <RecoveryRing pct={pct} reached={!!data?.reached} />
        <span className="flex flex-1 items-baseline justify-between gap-2 sidebar-collapsed:sr-only">
          Recuperação
          {data && (
            <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
              {data.doneMin}/{data.goalMin}
            </span>
          )}
        </span>
      </button>

      <DrawerContent className="pb-[env(safe-area-inset-bottom)] md:mx-auto md:max-w-md">
        <DrawerHeader className="text-left md:text-left">
          <DrawerTitle className="flex items-center gap-2 text-lg font-bold">
            <LeafIcon className="size-4 text-emerald-400" />
            Recuperação ativa
          </DrawerTitle>
          <DrawerDescription className="text-left">
            {data ? `Meta da semana ${formatMinutes(data.goalMin)}${data.reason ? ` (${data.reason})` : ""}` : "Carregando…"}
          </DrawerDescription>
        </DrawerHeader>
        <div className="flex flex-col gap-4 overflow-y-auto p-4">
          {data && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-end justify-between gap-3">
                <p className={cn("font-heading text-4xl font-bold tabular-nums", data.reached && "text-success")}>
                  {data.doneMin}
                  <span className="ml-1 text-lg font-semibold text-muted-foreground">/ {data.goalMin} min</span>
                </p>
                <p className="pb-1 text-sm text-muted-foreground">
                  {data.reached ? "Meta batida" : `Faltam ${formatMinutes(data.missingMin)}`}
                </p>
              </div>
              <Progress
                value={pct}
                aria-label="Recuperação ativa da semana em relação à meta"
                className={cn(
                  "[&_[data-slot=progress-track]]:h-2.5",
                  data.reached ? "[&_[data-slot=progress-indicator]]:bg-success" : "[&_[data-slot=progress-indicator]]:bg-emerald-400"
                )}
              />
              {data.suggestion && <p className="text-sm text-muted-foreground">{data.suggestion.text}</p>}
              {data.todayItems.length > 0 && (
                <ul className="flex flex-col gap-1 text-sm" aria-label="Recuperação ativa de hoje">
                  {data.todayItems.map((it, i) => (
                    <li key={it.entryId ?? `${it.source}-${i}`} className="flex items-center justify-between gap-2">
                      {it.label}
                      <span className="flex items-center gap-1 tabular-nums text-muted-foreground">
                        {it.min} min
                        {it.entryId && <MobilityRemoveButton id={it.entryId} label={`${it.label} ${it.min} min`} />}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <MobilityLogger />
        </div>
      </DrawerContent>
    </Drawer>
  )
}
