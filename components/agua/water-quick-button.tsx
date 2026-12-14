"use client"

import { useEffect, useState } from "react"
import { DropletIcon } from "lucide-react"

import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { dayKey } from "@/lib/dates"
import { cn } from "@/lib/utils"
import { formatLiters } from "@/lib/water"
import { loadWater, useWater, waterView } from "@/lib/water-store"
import { WaterGoalIcon } from "./water-goal-icon"
import { WaterLogger, WaterProgress } from "./water-logger"

/** Anel de progresso pequeno com a gota no meio. */
function WaterRing({ pct, reached }: { pct: number; reached: boolean }) {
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
            reached ? "stroke-success" : "stroke-sky-400"
          )}
        />
      </svg>
      {reached ? <WaterGoalIcon decorative className="size-4" /> : <DropletIcon className="size-3.5 text-sky-400" />}
    </span>
  )
}

/**
 * Atalho de água em todas as telas: no topo (celular) e na barra lateral
 * (iPad/computador). Um toque abre a gaveta com os botões de +250/+500 mL.
 */
export function WaterQuickButton({ variant }: { variant: "header" | "sidebar" }) {
  const water = useWater()
  const v = waterView(water)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    loadWater()
    // Voltou ao app: se o dia virou, busca o dia novo.
    const onVisible = () => {
      if (document.visibilityState === "visible" && water.date && water.date !== dayKey()) loadWater(true)
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => document.removeEventListener("visibilitychange", onVisible)
  }, [water.date])

  const ready = water.status === "ready"
  const label = ready
    ? `Água: ${formatLiters(v.totalMl)} de ${formatLiters(water.goal)} litros${v.reached ? ", meta batida" : ""}. Registrar água`
    : "Registrar água"

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <button
        type="button"
        onClick={() => {
          setOpen(true)
          if (water.status === "error") loadWater(true)
        }}
        aria-label={label}
        title={variant === "sidebar" ? "Água" : undefined}
        className={cn(
          variant === "header" &&
            "flex h-10 items-center gap-1.5 rounded-full border border-sky-400/25 bg-sky-400/10 py-1 pr-3 pl-1 text-sm font-semibold tabular-nums active:scale-95 motion-reduce:transform-none",
          variant === "sidebar" &&
            "flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground sidebar-collapsed:justify-center sidebar-collapsed:px-0"
        )}
      >
        <WaterRing pct={ready ? v.pct : 0} reached={ready && v.reached} />
        {variant === "header" ? (
          <span>{ready ? `${formatLiters(v.totalMl)} L` : "Água"}</span>
        ) : (
          <span className="flex flex-1 items-baseline justify-between gap-2 sidebar-collapsed:sr-only">
            Água
            {ready && (
              <span className="text-xs text-muted-foreground tabular-nums">
                {formatLiters(v.totalMl)} / {formatLiters(water.goal)} L
              </span>
            )}
          </span>
        )}
      </button>

      <DrawerContent className="pb-[env(safe-area-inset-bottom)] md:mx-auto md:max-w-md">
        <DrawerHeader className="text-left md:text-left">
          <DrawerTitle className="flex items-center gap-2 text-lg font-bold">
            <DropletIcon className="size-4 text-sky-400" />
            Água de hoje
          </DrawerTitle>
          <DrawerDescription className="text-left">
            {ready ? `Meta de ${formatLiters(water.goal)} L` : water.status === "error" ? "Não deu para carregar. Tente de novo." : "Carregando…"}
          </DrawerDescription>
        </DrawerHeader>
        <div className="flex flex-col gap-4 overflow-y-auto p-4">
          {ready && <WaterProgress water={water} />}
          <WaterLogger />
        </div>
      </DrawerContent>
    </Drawer>
  )
}
