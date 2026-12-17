"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CheckIcon, CircleCheckIcon, DropletIcon, MoonIcon, PencilIcon, ShieldAlertIcon, TriangleAlertIcon, XIcon } from "lucide-react"

import { InfoHint } from "@/components/app/info-hint"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { toast } from "@/components/ui/toast"
import { api, errorMessage } from "@/lib/api-client"
import { GAME_LEVELS, waterPlanProgress, type GameVerdict, type WaterStepProgress } from "@/lib/game-day"
import { gameVerdictInfo } from "@/lib/metric-info"
import type { GameDay } from "@/lib/services/game-day"
import { formatMl, type WaterEntry } from "@/lib/water"
import { useWater } from "@/lib/water-store"
import { cn } from "@/lib/utils"
import { GameDayDrawer } from "./game-day-drawer"

const toneText = {
  bad: "text-destructive",
  warn: "text-amber-400",
  good: "text-success",
  great: "text-primary",
} as const

const toneBar = {
  bad: "bg-destructive",
  warn: "bg-amber-400",
  good: "bg-success",
  great: "bg-primary",
} as const

const clock = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(iso))

/** Régua de 5 níveis, do "Não jogar" ao "Craque da partida". */
function LevelMeter({ verdict }: { verdict: GameVerdict }) {
  return (
    <div className="flex flex-col gap-1.5" role="img" aria-label={`Nível ${verdict.level + 1} de 5: ${verdict.label}`}>
      <div className="flex gap-1">
        {GAME_LEVELS.map((l, i) => (
          <span
            key={l.key}
            className={cn("h-2 flex-1 rounded-full", i <= verdict.level ? toneBar[verdict.tone] : "bg-muted")}
          />
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-muted-foreground">
        <span>Não jogar</span>
        <span>Craque</span>
      </div>
    </div>
  )
}

/**
 * Registros de água que valem para o plano: os do servidor (dia do jogo e
 * seguinte) e, para hoje, os do card Água ao vivo, para o "feito" aparecer
 * no mesmo toque do +250/+500/+750.
 */
function useGameWaterEntries(days: GameDay["waterDays"]): WaterEntry[] {
  const live = useWater()
  return useMemo(() => {
    if (live.status !== "ready" || !live.date) return days.flatMap((d) => d.entries)
    return [...days.filter((d) => d.date !== live.date).flatMap((d) => d.entries), ...live.entries]
  }, [days, live])
}

/** Relógio que anda de minuto em minuto, começando pela hora do servidor. */
function useNow(serverNow: string) {
  const [now, setNow] = useState(() => new Date(serverNow).getTime())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(id)
  }, [])
  return now
}

function stepNote(step: NonNullable<GameDay["water"]>["steps"][number], p: WaterStepProgress) {
  if (p.status === "done") return `Feito · ${formatMl(p.ml)}`
  if (p.ml > 0) return `${formatMl(p.ml)} de ${formatMl(step.targetMl)}`
  if (p.status === "missed") return "Não registrado"
  if (p.status === "skipped") return "Pulado"
  return null
}

/** Plano de água em horários, com "feito" em cada etapa e a próxima em destaque. */
function GameWater({ game }: { game: GameDay }) {
  const water = game.water!
  const entries = useGameWaterEntries(game.waterDays)
  const now = useNow(game.now)
  const progress = waterPlanProgress(water.steps, entries, now)
  const doneCount = progress.filter((p) => p.status === "done").length

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.12em] text-muted-foreground uppercase">
          <DropletIcon className="size-3.5 text-sky-400" />
          Água do jogo
        </p>
        <p className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
          {doneCount} de {water.steps.length} feitas
        </p>
      </div>
      <ol className="flex flex-col divide-y rounded-lg border">
        {water.steps.map((s, i) => {
          const p = progress[i]
          const done = p.status === "done"
          const current = p.status === "now"
          const past = p.status === "missed" || p.status === "skipped"
          const note = stepNote(s, p)
          const pct = Math.min(100, Math.round((p.ml / s.targetMl) * 100))
          return (
            <li
              key={s.label}
              aria-current={current ? "step" : undefined}
              className={cn(
                "flex items-start gap-3 px-3 py-2.5 transition-colors",
                done && "bg-success/5",
                current && "bg-sky-400/10 shadow-[inset_3px_0_0] shadow-sky-400",
                past && "opacity-60"
              )}
            >
              <span className="w-20 shrink-0 text-xs text-muted-foreground tabular-nums">{s.at}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex flex-wrap items-center gap-x-1.5 text-sm font-medium">
                  <span>
                    {s.label} · <span className={done ? "text-success" : "text-sky-300"}>{s.amount}</span>
                  </span>
                  {current && (
                    <span className="rounded-full bg-sky-400/20 px-1.5 py-px text-[10px] font-semibold tracking-wide text-sky-300 uppercase">
                      {p.open ? "Agora" : "Próxima"}
                    </span>
                  )}
                </span>
                {s.detail && <span className="text-xs text-muted-foreground">{s.detail}</span>}
                {current && p.ml > 0 && (
                  <span className="mt-1.5 h-1 w-full max-w-40 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <span className="block h-full rounded-full bg-sky-400" style={{ width: `${pct}%` }} />
                  </span>
                )}
                {note && (
                  <span className={cn("mt-1 text-xs", done ? "text-success" : current ? "text-sky-300" : "text-muted-foreground")}>
                    {note}
                  </span>
                )}
              </span>
              {done ? (
                <CircleCheckIcon className="mt-0.5 size-5 shrink-0 text-success" aria-label="Feito" />
              ) : (
                <span
                  aria-hidden
                  className={cn("mt-0.5 size-5 shrink-0 rounded-full border-2", current ? "border-sky-400" : "border-muted")}
                />
              )}
            </li>
          )
        })}
      </ol>
      <p className="text-xs text-muted-foreground">
        A água do card Água marca cada etapa sozinha, pelo horário do registro.
        {" "}Suor estimado no jogo: {(water.sweatMl / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} L.
        {water.usedDefaultWeight ? " Calculado com 75 kg: registre seu peso no check-in para ajustar." : ""}
      </p>
    </div>
  )
}

/** Card do jogo marcado: veredito em 5 níveis, avisos, cuidados e plano de água. */
export function GameDayCard({ game }: { game: GameDay }) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [removing, setRemoving] = useState(false)
  const { verdict, water } = game

  async function cancel() {
    setRemoving(true)
    try {
      await api(`/game-day?id=${encodeURIComponent(game.id)}`, { method: "DELETE" })
      toast.add({ title: "Jogo desmarcado", type: "success" })
      router.refresh()
    } catch (error) {
      toast.add({ title: "Não deu para desmarcar", description: errorMessage(error), type: "error" })
      setRemoving(false)
    }
  }

  return (
    <Card className="mb-3 border-football/40 md:mb-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-1 text-lg font-bold">
          {game.registered ? "Pós-jogo" : "Dia de jogo"}
          {verdict && <InfoHint info={gameVerdictInfo(verdict.level)} />}
        </CardTitle>
        <CardDescription>
          {game.title} · {game.kickoffLabel} · {game.durationMin} min{game.registered ? " · registrado" : ""}
        </CardDescription>
        {!game.registered && (
        <CardAction className="flex gap-1">
          <Button variant="ghost" size="icon" aria-label="Editar jogo" onClick={() => setEditing(true)}>
            <PencilIcon />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Desmarcar jogo" disabled={removing} onClick={cancel}>
            <XIcon />
          </Button>
        </CardAction>
        )}
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {verdict ? (
          <div className="grid gap-5 md:grid-cols-[1.2fr_1fr] md:gap-6">
            <div className="flex flex-col gap-3">
              <p className={cn("font-heading text-2xl font-bold md:text-3xl", toneText[verdict.tone])}>{verdict.label}</p>
              <LevelMeter verdict={verdict} />
              <p className="text-sm leading-relaxed">{verdict.message}</p>

              {verdict.positives.length > 0 && (
                <ul className="flex flex-wrap gap-1.5" aria-label="A seu favor">
                  {verdict.positives.map((p) => (
                    <li key={p} className="flex items-center gap-1 rounded-full bg-success/10 px-2.5 py-1 text-xs text-success">
                      <CheckIcon className="size-3" />
                      {p}
                    </li>
                  ))}
                </ul>
              )}

              {verdict.warnings.length > 0 && (
                <ul className="flex flex-col gap-2" aria-label="Avisos">
                  {verdict.warnings.map((w) => (
                    <li
                      key={w.text}
                      className={cn(
                        "flex items-start gap-2 rounded-lg border p-2.5 text-xs leading-relaxed",
                        w.tone === "bad"
                          ? "border-destructive/40 bg-destructive/10"
                          : "border-amber-400/40 bg-amber-400/10 text-amber-100"
                      )}
                    >
                      {w.tone === "bad" ? (
                        <ShieldAlertIcon className="mt-px size-3.5 shrink-0 text-destructive" />
                      ) : (
                        <TriangleAlertIcon className="mt-px size-3.5 shrink-0 text-amber-400" />
                      )}
                      {w.text}
                    </li>
                  ))}
                </ul>
              )}

              <Collapsible>
                <CollapsibleTrigger className="text-sm font-medium text-primary underline-offset-4 hover:underline">
                  Cuidados para o jogo
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-sm text-muted-foreground">
                    {verdict.care.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </CollapsibleContent>
              </Collapsible>
            </div>

            {water && <GameWater game={game} />}
          </div>
        ) : game.registered && water ? (
          <div className="md:max-w-xl">
            <GameWater game={game} />
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-lg bg-muted/50 p-3 text-sm">
            <MoonIcon className="mt-0.5 size-4 shrink-0 text-primary" />
            <div className="flex flex-col gap-1">
              <p className="font-medium">O veredito sai amanhã cedo, com o sono desta noite e o check-in.</p>
              <p className="text-muted-foreground">
                Hoje: beba água ao longo do dia, evite treino pesado e tente dormir 8h ou mais. Amanhã cedo, faça o check-in.
              </p>
              {game.health !== "ok" && (
                <p className="text-amber-300">
                  Você marcou {game.health === "mild" ? "dor leve" : game.health === "sick" ? "febre ou doença" : "uma dor que atrapalha"}. Se
                  mudar até amanhã, atualize no lápis acima.
                </p>
              )}
            </div>
          </div>
        )}

        {game.finished && (
          <Button className="self-start" nativeButton={false} render={<Link href="/treino" />}>
            Registrar o jogo de {clock(game.kickoff)}
          </Button>
        )}
      </CardContent>

      {editing && (
        <GameDayDrawer
          open={editing}
          onOpenChange={setEditing}
          initial={{
            day: game.isToday ? "today" : "tomorrow",
            kickoff: clock(game.kickoff),
            durationMin: game.durationMin,
            type: game.type,
            health: game.health,
          }}
        />
      )}
    </Card>
  )
}

/** Botão "Tenho jogo" do topo do Painel. */
export function GameDayButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        size="lg"
        variant="outline"
        className="h-11 w-full px-5 text-base font-semibold md:w-auto"
        onClick={() => setOpen(true)}
      >
        Tenho jogo
      </Button>
      {open && <GameDayDrawer open={open} onOpenChange={setOpen} />}
    </>
  )
}
