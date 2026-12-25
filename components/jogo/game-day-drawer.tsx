"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { ChoiceButton } from "@/components/app/choice-button"
import { FormField } from "@/components/app/form-field"
import { Button } from "@/components/ui/button"
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { toast } from "@/components/ui/toast"
import { api, errorMessage } from "@/lib/api-client"
import { GAME_HEALTH_OPTIONS, type GameHealth, type GameType } from "@/lib/game-day"

const DURATIONS = [60, 90, 120]

export type GameDraft = {
  day: "today" | "tomorrow"
  kickoff: string
  durationMin: number
  type: GameType
  health: GameHealth
}

/** Próxima hora cheia (no fuso do atleta), ou 20:00 se já passou das 22h. */
function nextHour() {
  const h = Number(
    new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hourCycle: "h23" }).format(new Date())
  )
  return h >= 22 ? "20:00" : `${String(h + 1).padStart(2, "0")}:00`
}

/**
 * "Tenho jogo": gaveta para marcar um jogo fora do plano (hoje ou amanhã),
 * com horário, duração, tipo e a pergunta sobre dor, lesão ou febre.
 */
export function GameDayDrawer({
  open,
  onOpenChange,
  initial,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initial?: GameDraft | null
}) {
  const router = useRouter()
  const [draft, setDraft] = useState<GameDraft>(
    () => initial ?? { day: "today", kickoff: nextHour(), durationMin: 90, type: "casual", health: "ok" }
  )
  const [saving, setSaving] = useState(false)
  const set = <K extends keyof GameDraft>(k: K, v: GameDraft[K]) => setDraft((d) => ({ ...d, [k]: v }))

  async function save() {
    setSaving(true)
    try {
      await api("/game-day", { body: draft })
      toast.add({
        title: "Jogo marcado",
        description: `${draft.day === "today" ? "Hoje" : "Amanhã"} às ${draft.kickoff}. Veja o veredito e o plano de água no Painel.`,
        type: "success",
      })
      onOpenChange(false)
      router.refresh()
    } catch (error) {
      toast.add({ title: "Não deu para marcar o jogo", description: errorMessage(error), type: "error" })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="pb-[env(safe-area-inset-bottom)] md:mx-auto md:max-w-md">
        <DrawerHeader className="text-left md:text-left">
          <DrawerTitle>Tenho jogo</DrawerTitle>
          <DrawerDescription className="text-left">
            O app ajusta a água e diz como você está para jogar.
          </DrawerDescription>
        </DrawerHeader>
        <div className="flex flex-col gap-5 overflow-y-auto p-4">
          <FormField label="Quando">
            <div className="flex gap-2">
              <ChoiceButton className="flex-1 px-2" selected={draft.day === "today"} onClick={() => set("day", "today")}>Hoje</ChoiceButton>
              <ChoiceButton className="flex-1 px-2" selected={draft.day === "tomorrow"} onClick={() => set("day", "tomorrow")}>Amanhã</ChoiceButton>
            </div>
          </FormField>

          <div className="grid grid-cols-[1fr_1.4fr] gap-3">
            <FormField id="jogo-horario" label="Horário">
              <Input
                id="jogo-horario"
                type="time"
                value={draft.kickoff}
                onChange={(e) => set("kickoff", e.target.value)}
                required
              />
            </FormField>
            <FormField label="Duração">
              <div className="flex gap-1.5">
                {DURATIONS.map((m) => (
                  <ChoiceButton key={m} className="flex-1 px-2" selected={draft.durationMin === m} onClick={() => set("durationMin", m)}>
                    {m}′
                  </ChoiceButton>
                ))}
              </div>
            </FormField>
          </div>

          <FormField label="Tipo">
            <div className="flex gap-2">
              <ChoiceButton className="flex-1 px-2" selected={draft.type === "casual"} onClick={() => set("type", "casual")}>Pelada / amistoso</ChoiceButton>
              <ChoiceButton className="flex-1 px-2" selected={draft.type === "official"} onClick={() => set("type", "official")}>Jogo oficial</ChoiceButton>
            </div>
          </FormField>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Tem alguma dor localizada, lesão ou febre?</legend>
            <div className="grid grid-cols-2 gap-2">
              {GAME_HEALTH_OPTIONS.map((o) => (
                <ChoiceButton
                  key={o.value}
                  selected={draft.health === o.value}
                  tone={o.value === "ok" ? "success" : o.value === "mild" ? "warning" : "destructive"}
                  onClick={() => set("health", o.value)}
                >
                  {o.label}
                </ChoiceButton>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Dor localizada é diferente do cansaço muscular geral do check-in: é o que mais pesa no risco de lesão.
            </p>
          </fieldset>

          <Button size="lg" disabled={saving || !draft.kickoff} onClick={save}>
            {saving ? "Salvando…" : initial ? "Salvar alterações" : "Marcar jogo"}
          </Button>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
