"use client"

import { useMemo, useState, useSyncExternalStore } from "react"
import Link from "next/link"
import { DumbbellIcon, PauseIcon } from "lucide-react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  clearWorkoutDraft,
  minutesAgoLabel,
  subscribeWorkoutDraft,
  workoutDraftSnapshot,
  type WorkoutDraft,
} from "@/lib/workout-draft"
import { cn } from "@/lib/utils"

const serverSnapshot = () => null

/** Lê o rascunho do treino em andamento e acompanha as mudanças. */
export function useWorkoutDraft() {
  const raw = useSyncExternalStore(subscribeWorkoutDraft, workoutDraftSnapshot, serverSnapshot)
  return useMemo(() => {
    if (!raw) return null
    try {
      const draft = JSON.parse(raw) as WorkoutDraft
      return draft?.v === 1 ? draft : null
    } catch {
      return null
    }
  }, [raw])
}

/**
 * Aviso de "treino em andamento" (painel, escolha de treino e outro treino aberto),
 * com atalho para voltar e opção de descartar.
 */
export function ResumeWorkoutBanner({
  excludeKey,
  note,
  className,
}: {
  /** Não mostra se o rascunho for deste treino (já está aberto). */
  excludeKey?: string
  /** Texto extra (ex.: aviso de que começar outro descarta este). */
  note?: string
  className?: string
}) {
  const draft = useWorkoutDraft()
  const [confirming, setConfirming] = useState(false)

  if (!draft || draft.key === excludeKey) return null

  const paused = draft.timer.startedAt === null
  const { done, total } = draft.progress

  return (
    <>
      <Card className={cn("bg-primary/5 ring-primary/50", className)} size="sm">
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary">
              {paused ? <PauseIcon className="size-5" /> : <DumbbellIcon className="size-5" />}
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium tracking-[0.12em] text-primary uppercase">
                {paused ? "Treino pausado" : "Treino em andamento"}
              </p>
              <p className="truncate font-heading text-base font-bold">{draft.label}</p>
              <p className="text-xs text-muted-foreground">
                {done}/{total} séries · última alteração {minutesAgoLabel(draft.lastActivityAt)}
              </p>
              {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
            </div>
          </div>
          <div className="flex gap-2 sm:shrink-0">
            <Button variant="ghost" className="h-11 flex-1 sm:flex-none" onClick={() => setConfirming(true)}>
              Descartar
            </Button>
            <Button
              className="h-11 flex-[2] font-semibold sm:flex-none"
              nativeButton={false}
              render={<Link href={draft.href} />}
            >
              Continuar treino
            </Button>
          </div>
        </CardContent>
      </Card>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Descartar {draft.label}?</AlertDialogTitle>
            <AlertDialogDescription>
              As {done} séries registradas neste aparelho serão apagadas. Isso não dá para desfazer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Manter</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                clearWorkoutDraft()
                setConfirming(false)
              }}
            >
              Descartar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
