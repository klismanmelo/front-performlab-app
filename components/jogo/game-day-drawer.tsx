"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui/button"
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "@/components/ui/toast"
import { api, errorMessage } from "@/lib/api-client"
import { GAME_HEALTH_OPTIONS, type GameHealth, type GameType } from "@/lib/game-day"
import { cn } from "@/lib/utils"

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

function Chip({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <Button type="button" variant={active ? "default" : "outline"} className="h-11 flex-1" onClick={onClick} aria-pressed={active}>
      {children}
    </Button>
  )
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
          <DrawerTitle className="text-lg font-bold">Tenho jogo</DrawerTitle>
          <DrawerDescription className="text-left">
            O app ajusta a água e diz como você está para jogar.
          </DrawerDescription>
        </DrawerHeader>
        <div className="flex flex-col gap-5 overflow-y-auto p-4">
          <div className="flex flex-col gap-2">
            <Label>Quando</Label>
            <div className="flex gap-2">
              <Chip active={draft.day === "today"} onClick={() => set("day", "today")}>Hoje</Chip>
              <Chip active={draft.day === "tomorrow"} onClick={() => set("day", "tomorrow")}>Amanhã</Chip>
            </div>
          </div>

          <div className="grid grid-cols-[1fr_1.4fr] gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="jogo-horario">Horário</Label>
              <Input
                id="jogo-horario"
                type="time"
                value={draft.kickoff}
                onChange={(e) => set("kickoff", e.target.value)}
                className="h-11 text-base"
                required
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label>Duração</Label>
              <div className="flex gap-1.5">
                {DURATIONS.map((m) => (
                  <Chip key={m} active={draft.durationMin === m} onClick={() => set("durationMin", m)}>
                    {m}′
                  </Chip>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label>Tipo</Label>
            <div className="flex gap-2">
              <Chip active={draft.type === "casual"} onClick={() => set("type", "casual")}>Pelada / amistoso</Chip>
              <Chip active={draft.type === "official"} onClick={() => set("type", "official")}>Jogo oficial</Chip>
            </div>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Tem alguma dor localizada, lesão ou febre?</legend>
            <div className="grid grid-cols-2 gap-2">
              {GAME_HEALTH_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={draft.health === o.value}
                  onClick={() => set("health", o.value)}
                  className={cn(
                    "h-11 rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                    draft.health === o.value
                      ? o.value === "ok"
                        ? "border-success bg-success/15 text-success"
                        : o.value === "mild"
                          ? "border-amber-400 bg-amber-400/15 text-amber-300"
                          : "border-destructive bg-destructive/15 text-destructive"
                      : "text-muted-foreground hover:bg-muted"
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Dor localizada é diferente do cansaço muscular geral do check-in: é o que mais pesa no risco de lesão.
            </p>
          </fieldset>

          <Button size="lg" className="h-12 text-base font-semibold" disabled={saving || !draft.kickoff} onClick={save}>
            {saving ? "Salvando…" : initial ? "Salvar alterações" : "Marcar jogo"}
          </Button>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
