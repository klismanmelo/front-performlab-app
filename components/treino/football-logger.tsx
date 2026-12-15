"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { PageHeader } from "@/components/app/page-header"
import { WorkoutSavedDrawer } from "@/components/compartilhar/share-buttons"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { api, errorMessage } from "@/lib/api-client"
import { formatNumber, parseDecimal } from "@/lib/format"
import type { FootballForLogger } from "@/lib/services/workouts"
import { cn } from "@/lib/utils"
import type { WeatherLocation } from "@/lib/weather"
import { WeatherPanel } from "./weather-panel"

const DEFAULT_TITLES = ["Jogo", "Campo · técnica + intervalado"]

const clock = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(
    new Date(iso)
  )

/**
 * Registro de jogo ou sessão de campo: sem séries, só o que entra na carga
 * (duração × RPE) e como o atleta se sentiu. Se o Watch gravou o futebol
 * hoje, a duração e o horário vêm dele.
 */
export function FootballLogger({ data }: { data: FootballForLogger }) {
  const router = useRouter()
  const titles = [...new Set([...data.planned.map((p) => p.title), ...DEFAULT_TITLES])]
  const [title, setTitle] = useState(titles[0])
  const [watchIndex, setWatchIndex] = useState<number | null>(data.watch.length ? data.watch.length - 1 : null)
  const watch = watchIndex === null ? null : data.watch[watchIndex]
  const [minutes, setMinutes] = useState(watch ? String(watch.durationMin) : "")
  const [rpe, setRpe] = useState<number | null>(null)
  const [energy, setEnergy] = useState("")
  const [soreness, setSoreness] = useState("")
  const [notes, setNotes] = useState("")
  const [saving, setSaving] = useState(false)
  const [savedId, setSavedId] = useState<string | null>(null)
  const [location, setLocation] = useState<WeatherLocation | null>(data.place)
  // Sem jogo do Watch, o clima é o de agora (a tela é aberta logo depois do jogo).
  const [openedAt] = useState(() => Date.now())
  const typedMin = parseDecimal(minutes)
  const span = watch
    ? { start: watch.start, end: watch.end }
    : {
        start: new Date(openedAt - Math.min(Math.max(typedMin ?? 60, 1), 600) * 60_000).toISOString(),
        end: new Date(openedAt).toISOString(),
      }

  function chooseWatch(i: number | null) {
    setWatchIndex(i)
    if (i !== null) setMinutes(String(data.watch[i].durationMin))
  }

  async function save() {
    const durationMin = parseDecimal(minutes)
    if (!rpe) {
      toast.add({ title: "Escolha o RPE", description: "É o que calcula a carga do jogo.", type: "error" })
      return
    }
    setSaving(true)
    try {
      const planned = data.planned.find((p) => p.title === title)
      const saved = await api<{ id: string }>("/sessions", {
        body: {
          plannedSessionId: planned?.id ?? null,
          kind: "FOOTBALL",
          title: title.trim() || "Jogo",
          startedAt: watch?.start ?? null,
          date: watch?.end,
          durationMin: durationMin ? Math.round(durationMin) : null,
          rpe,
          energy: parseDecimal(energy),
          soreness: parseDecimal(soreness),
          notes: notes.trim() || null,
          weatherLocation: location,
        },
      })
      toast.add({
        title: "Futebol salvo",
        description: `${title}${durationMin ? ` · ${Math.round(durationMin)} min` : ""} · RPE ${rpe}`,
        type: "success",
      })
      // Antes de voltar ao Painel, oferece o adesivo do jogo para o Stories.
      setSavedId(saved.id)
    } catch (error) {
      toast.add({ title: "Não foi possível salvar", description: errorMessage(error), type: "error" })
      setSaving(false)
    }
  }

  return (
    <>
      {savedId && (
        <WorkoutSavedDrawer
          sessionId={savedId}
          onDone={() => {
            router.push("/")
            router.refresh()
          }}
        />
      )}
      <PageHeader eyebrow={data.dateLabel} title="Registrar jogo ou campo" />
      <div className="grid gap-4 lg:grid-cols-[1fr_320px] lg:items-start">
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-bold">O que foi</CardTitle>
            <CardDescription>
              {data.planned.length ? `Planejado para hoje: ${data.planned.map((p) => p.title).join(" + ")}` : "Fora do plano"}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              {titles.map((t) => (
                <Button key={t} type="button" variant={title === t ? "default" : "outline"} onClick={() => setTitle(t)}>
                  {t}
                </Button>
              ))}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="titulo-jogo">Nome</Label>
              <Input id="titulo-jogo" value={title} onChange={(e) => setTitle(e.target.value)} className="h-11" />
            </div>

            <div className="flex flex-col gap-2">
              <Label>Apple Watch</Label>
              {data.watch.length ? (
                <div className="flex flex-col gap-2">
                  {data.watch.map((w, i) => (
                    <button
                      key={w.start}
                      type="button"
                      onClick={() => chooseWatch(i)}
                      className={cn(
                        "rounded-lg border px-3 py-2 text-left text-sm transition-colors hover:bg-muted/40",
                        watchIndex === i && "border-primary bg-primary/10"
                      )}
                    >
                      Futebol {clock(w.start)}–{clock(w.end)} · {w.durationMin} min
                      {w.distanceKm ? ` · ${formatNumber(w.distanceKm, 1)} km` : ""}
                      {w.avgHr ? ` · FC ${w.avgHr}` : ""}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => chooseWatch(null)}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-muted/40",
                      watchIndex === null && "border-primary bg-primary/10"
                    )}
                  >
                    Não é nenhum destes
                  </button>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Nenhum futebol do Watch importado hoje. Preencha a duração; quando o treino do Watch chegar pelo Saúde, ele
                  não conta duas vezes.
                </p>
              )}
            </div>

            <WeatherPanel
              place={data.place}
              start={span.start}
              end={span.end}
              during={Boolean(watch)}
              onLocationChange={setLocation}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base font-bold">Ao finalizar</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label>Esforço percebido (RPE)</Label>
              <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Esforço percebido">
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={rpe === n}
                    onClick={() => setRpe(n)}
                    className={cn(
                      "h-11 rounded-lg border bg-input/30 font-heading text-base font-semibold tabular-nums transition-colors hover:bg-input/50",
                      rpe === n && "border-primary bg-primary text-primary-foreground hover:bg-primary"
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">Escolha de 1 (muito leve) a 10 (máximo)</p>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="duracao-jogo">Duração (min)</Label>
              <Input
                id="duracao-jogo"
                inputMode="numeric"
                placeholder="60"
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                className="h-11 text-center"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-2">
                <Label htmlFor="energia-jogo">Energia (1–5)</Label>
                <Input
                  id="energia-jogo"
                  inputMode="numeric"
                  placeholder="4"
                  value={energy}
                  onChange={(e) => setEnergy(e.target.value)}
                  className="h-11 text-center"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="dor-jogo">Dor muscular (0–10)</Label>
                <Input
                  id="dor-jogo"
                  inputMode="numeric"
                  placeholder="2"
                  value={soreness}
                  onChange={(e) => setSoreness(e.target.value)}
                  className="h-11 text-center"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="notas-jogo">Notas</Label>
              <Textarea
                id="notas-jogo"
                placeholder="Ex.: society, 2 gols, posteriores pesados no fim"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <Button size="lg" className="h-12 text-base" onClick={save} disabled={saving}>
              {saving ? "Salvando…" : "Salvar"}
            </Button>
            <Button variant="ghost" render={<Link href="/treino?trocar=1" />} nativeButton={false}>
              Escolher outro treino
            </Button>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
