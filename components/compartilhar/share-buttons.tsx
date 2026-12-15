"use client"

import { useState } from "react"
import { CheckIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { api } from "@/lib/api-client"
import { dayKey, shortDateLabel } from "@/lib/dates"
import type { RecoverySticker, SleepSticker, WorkoutSticker } from "@/lib/share/stickers"
import { useWater, waterView } from "@/lib/water-store"
import { goalReason, type ClientWater } from "@/lib/water"
import { ShareStickerButton, ShareStickerDrawer } from "./share-sticker"

/** Adesivo de água com o total do momento (o mesmo estado do botão rápido de água). */
export function WaterShareButton({
  initial,
  apparentC,
  className,
}: {
  initial: ClientWater
  apparentC: number | null
  className?: string
}) {
  const live = useWater()
  return (
    <ShareStickerButton
      className={className}
      sticker={() => {
        const water = live.status === "ready" && live.date === initial.date ? live : { ...initial, status: "ready" as const }
        const v = waterView(water)
        return {
          kind: "water",
          totalMl: v.totalMl,
          goalMl: water.goal,
          apparentC: water.heat ? apparentC : null,
          reason: goalReason(water),
          dateLabel: shortDateLabel(water.date || dayKey()),
        }
      }}
    />
  )
}

/** Adesivo de prontidão: nota do dia, frase e sono / FC de repouso / VFC. */
export function ReadinessShareButton({
  data,
  className,
}: {
  data: Omit<RecoverySticker, "kind" | "dateLabel">
  className?: string
}) {
  return (
    <ShareStickerButton
      className={className}
      sticker={() => ({ kind: "recovery", ...data, dateLabel: shortDateLabel(dayKey()) })}
    />
  )
}

/** Adesivo de sono: duração, horários, eficiência e estágios da última noite. */
export function SleepShareButton({
  data,
  className,
}: {
  data: Omit<SleepSticker, "kind" | "dateLabel"> & { dayKey: string }
  className?: string
}) {
  return (
    <ShareStickerButton
      className={className}
      sticker={() => {
        const { dayKey: key, ...rest } = data
        return { kind: "sleep", ...rest, dateLabel: shortDateLabel(key) }
      }}
    />
  )
}

function loadWorkout(sessionId: string) {
  return () => api<WorkoutSticker>(`/sessions/${sessionId}/share`)
}

/** Ícone de compartilhar numa sessão já feita (Últimas sessões). */
export function WorkoutShareButton({ sessionId, className }: { sessionId: string; className?: string }) {
  return <ShareStickerButton iconOnly label="Compartilhar treino" className={className} sticker={loadWorkout(sessionId)} />
}

/**
 * Abre sozinha logo depois de salvar o treino, com o adesivo pronto para
 * postar. Fechar (ou "Concluir") segue para onde o app ia antes.
 */
export function WorkoutSavedDrawer({ sessionId, onDone }: { sessionId: string; onDone: () => void }) {
  const [open, setOpen] = useState(true)
  const close = () => {
    setOpen(false)
    onDone()
  }
  return (
    <ShareStickerDrawer
      open={open}
      onOpenChange={(next) => (next ? setOpen(true) : close())}
      sticker={loadWorkout(sessionId)}
      title="Treino salvo! Bora postar?"
      description="O adesivo do treino, para o Instagram Stories."
      footer={
        <Button type="button" variant="ghost" className="h-10 w-full" onClick={close}>
          <CheckIcon />
          Concluir
        </Button>
      }
    />
  )
}
