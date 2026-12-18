"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { PlusIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { api, errorMessage } from "@/lib/api-client"
import { MOBILITY_KINDS, MOBILITY_PRESETS, type MobilityKind } from "@/lib/active-recovery"

/** Avisa as outras partes da tela (Painel, barra lateral) que a recuperação mudou. */
export const RECOVERY_CHANGED = "prime-atleta:recuperacao"
function notifyChanged() {
  window.dispatchEvent(new Event(RECOVERY_CHANGED))
}

/**
 * Registro rápido de recuperação ativa feita sem o Watch: escolhe o tipo e
 * toca nos minutos. Depois de salvar, recarrega o Painel.
 */
export function MobilityLogger() {
  const router = useRouter()
  const [kind, setKind] = useState<MobilityKind>("mobilidade")
  const [pending, startTransition] = useTransition()

  function add(min: number) {
    startTransition(async () => {
      try {
        await api("/active-recovery", { body: { id: crypto.randomUUID(), min, kind } })
        notifyChanged()
        router.refresh()
      } catch (error) {
        toast.add({ title: "Não deu para salvar", description: errorMessage(error), type: "error" })
      }
    })
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-muted-foreground">Fez sem o Watch? Registre aqui.</p>
      <ToggleGroup
        value={[kind]}
        onValueChange={(v) => v[0] && setKind(v[0] as MobilityKind)}
        spacing={1}
        className="w-full flex-wrap rounded-xl border bg-card p-1"
        aria-label="Tipo"
      >
        {(Object.keys(MOBILITY_KINDS) as MobilityKind[]).map((k) => (
          <ToggleGroupItem
            key={k}
            value={k}
            className="h-8 flex-1 px-2 text-xs data-pressed:bg-primary data-pressed:font-semibold data-pressed:text-primary-foreground"
          >
            {MOBILITY_KINDS[k]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div className="grid grid-cols-3 gap-2">
        {MOBILITY_PRESETS.map((min) => (
          <Button key={min} variant="outline" className="h-11 text-base font-semibold" disabled={pending} onClick={() => add(min)}>
            <PlusIcon />
            {min} min
          </Button>
        ))}
      </div>
    </div>
  )
}

/** Apaga um registro manual de hoje. */
export function MobilityRemoveButton({ id, label }: { id: string; label: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={`Apagar ${label}`}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          try {
            await api(`/active-recovery?id=${encodeURIComponent(id)}`, { method: "DELETE" })
            notifyChanged()
            router.refresh()
          } catch (error) {
            toast.add({ title: "Não deu para apagar", description: errorMessage(error), type: "error" })
          }
        })
      }
    >
      <XIcon />
    </Button>
  )
}
