"use client"

import { useEffect, useState } from "react"
import { DropletIcon } from "lucide-react"

import { ProgressRing } from "@/components/app/progress-ring"
import { SidebarButton } from "@/components/app/sidebar-item"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { dayKey } from "@/lib/dates"
import { formatLiters } from "@/lib/water"
import { loadWater, useWater, waterView } from "@/lib/water-store"
import { WaterGoalIcon } from "./water-goal-icon"
import { WaterLogger, WaterProgress } from "./water-logger"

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
  const ring = (
    <ProgressRing pct={ready ? v.pct : 0} reached={ready && v.reached} tone="water">
      {ready && v.reached ? <WaterGoalIcon decorative className="size-4" /> : <DropletIcon className="size-3.5 text-water" />}
    </ProgressRing>
  )

  function openDrawer() {
    setOpen(true)
    if (water.status === "error") loadWater(true)
  }

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      {variant === "header" ? (
        <Button
          variant="outline"
          onClick={openDrawer}
          aria-label={label}
          className="rounded-full pr-3 pl-1 font-semibold tabular-nums dark:border-water/25 dark:bg-water/10 dark:hover:bg-water/20"
        >
          {ring}
          {ready ? `${formatLiters(v.totalMl)} L` : "Água"}
        </Button>
      ) : (
        <SidebarButton onClick={openDrawer} aria-label={label} title="Água">
          {ring}
          <span className="flex flex-1 items-baseline justify-between gap-2 sidebar-collapsed:sr-only">
            Água
            {ready && (
              <span className="text-xs text-muted-foreground tabular-nums">
                {formatLiters(v.totalMl)} / {formatLiters(water.goal)} L
              </span>
            )}
          </span>
        </SidebarButton>
      )}

      <DrawerContent className="pb-[env(safe-area-inset-bottom)] md:mx-auto md:max-w-md">
        <DrawerHeader className="text-left md:text-left">
          <DrawerTitle className="flex items-center gap-2">
            <DropletIcon className="size-4 text-water" />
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
