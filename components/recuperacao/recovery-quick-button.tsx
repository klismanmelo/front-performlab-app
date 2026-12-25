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
import { GoalProgress } from "@/components/app/goal-progress"
import { ProgressRing } from "@/components/app/progress-ring"
import { SidebarButton } from "@/components/app/sidebar-item"
import { formatMinutes } from "@/lib/active-recovery"
import { api } from "@/lib/api-client"
import type { ClientActiveRecovery } from "@/lib/services/dashboard"
import { MobilityLogger, MobilityRemoveButton, RECOVERY_CHANGED } from "./mobility-logger"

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
      <SidebarButton
        onClick={() => {
          setOpen(true)
          load()
        }}
        aria-label={label}
        title="Recuperação"
      >
        <ProgressRing pct={pct} reached={!!data?.reached} tone="recovery">
          {data?.reached ? <CheckIcon className="size-3.5 text-success" /> : <LeafIcon className="size-3.5 text-recovery" />}
        </ProgressRing>
        <span className="flex flex-1 items-baseline justify-between gap-2 sidebar-collapsed:sr-only">
          Recuperação
          {data && (
            <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
              {data.doneMin}/{data.goalMin}
            </span>
          )}
        </span>
      </SidebarButton>

      <DrawerContent className="pb-[env(safe-area-inset-bottom)] md:mx-auto md:max-w-md">
        <DrawerHeader className="text-left md:text-left">
          <DrawerTitle className="flex items-center gap-2">
            <LeafIcon className="size-4 text-recovery" />
            Recuperação ativa
          </DrawerTitle>
          <DrawerDescription className="text-left">
            {data ? `Meta da semana ${formatMinutes(data.goalMin)}${data.reason ? ` (${data.reason})` : ""}` : "Carregando…"}
          </DrawerDescription>
        </DrawerHeader>
        <div className="flex flex-col gap-4 overflow-y-auto p-4">
          {data && (
            <div className="flex flex-col gap-2.5">
              <GoalProgress
                value={data.doneMin}
                goal={`${data.goalMin} min`}
                pct={pct}
                reached={data.reached}
                status={`Faltam ${formatMinutes(data.missingMin)}`}
                tone="recovery"
                label="Recuperação ativa da semana em relação à meta"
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
