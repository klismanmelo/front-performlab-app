"use client"

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowLeftIcon, ArrowRightIcon, RotateCcwIcon, Share2Icon, XIcon } from "lucide-react"

import { BrandMark } from "@/components/app/brand"
import { ShareStickerDrawer } from "@/components/compartilhar/share-sticker"
import { ScoreRing } from "@/components/landing/score-ring"
import { useCountUp } from "@/components/landing/use-in-view"
import { MARK_PRIME } from "@/lib/brand-mark"
import { formatMinutes } from "@/lib/active-recovery"
import { dayMonthLabel } from "@/lib/dates"
import { formatNumber, formatSleep } from "@/lib/format"
import type { WeekSticker } from "@/lib/share/stickers"
import { cn } from "@/lib/utils"
import type { WeekFacts, WeekReport } from "@/lib/weekly-summary"
import { InsightIcon, InsightList } from "./insight-list"
import { markWeekSeen } from "./seen-week"
import { WeekBars } from "./week-bars"

/*
 * A apresentação da semana: uma sequência de capítulos em tela cheia, no ritmo
 * do atleta (botões, setas do teclado ou deslizar o dedo). Capítulo sem dado
 * não entra na sequência.
 */

type Props = { facts: WeekFacts; report: WeekReport; rangeLabel: string }

type Photo = keyof typeof PHOTOS
const PHOTOS = {
  stadium: { src: "/landing/foto-futebol-noite.webp", position: "50% 60%" },
  gym: { src: "/landing/foto-musculacao.webp", position: "50% 50%" },
  run: { src: "/landing/foto-corrida.webp", position: "50% 70%" },
  sunset: { src: "/landing/foto-yoga-por-do-sol.webp", position: "50% 60%" },
} as const

type Chapter = { id: string; name: string; photo?: Photo; wide?: boolean; body: ReactNode }

const at = (i: number) => ({ "--i": i }) as CSSProperties
const signed = (n: number, digits = 0) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${formatNumber(Math.abs(n), digits)}`

export function WeekShow({ facts, report, rangeLabel }: Props) {
  const [index, setIndex] = useState(0)
  const [sharing, setSharing] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)

  const chapters = buildChapters({ facts, report, rangeLabel }, () => setSharing(true), () => setIndex(0))
  const last = chapters.length - 1
  const chapter = chapters[index]
  const go = useCallback((step: number) => setIndex((i) => Math.max(0, Math.min(last, i + step))), [last])

  useEffect(() => markWeekSeen(facts.start), [facts.start])

  // Capítulo novo começa do topo e recebe o foco, para o leitor de tela anunciar.
  useEffect(() => {
    stage.current?.scrollTo(0, 0)
    if (index > 0) stage.current?.focus({ preventScroll: true })
  }, [index])

  useEffect(() => {
    if (sharing) return
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === "ArrowRight" || e.key === "PageDown") go(1)
      else if (e.key === "ArrowLeft" || e.key === "PageUp") go(-1)
      else return
      e.preventDefault()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [go, sharing])

  return (
    <div
      className="week-show fixed inset-0 isolate flex flex-col overflow-hidden bg-background"
      onTouchStart={(e) => {
        touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null
      }}
      onTouchEnd={(e) => {
        const from = touch.current
        touch.current = null
        if (!from || sharing) return
        const dx = e.changedTouches[0].clientX - from.x
        const dy = e.changedTouches[0].clientY - from.y
        if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.8) go(dx < 0 ? 1 : -1)
      }}
    >
      <Backdrop photo={chapter.photo} opening={index === 0} />

      <header className="z-10 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] sm:px-8 sm:pt-5">
        <nav aria-label="Capítulos" className="flex gap-1">
          {chapters.map((c, i) => (
            <button
              key={c.id}
              type="button"
              aria-label={`${c.name}, ${i + 1} de ${chapters.length}`}
              aria-current={i === index ? "step" : undefined}
              onClick={() => setIndex(i)}
              className="group -my-2 flex-1 py-3 outline-none"
            >
              <span
                className={cn(
                  "block h-1 rounded-full transition-colors duration-500 group-hover:bg-foreground/60 group-focus-visible:ring-2 group-focus-visible:ring-ring",
                  i <= index ? "bg-primary" : "bg-foreground/20"
                )}
              />
            </button>
          ))}
        </nav>
        <div className="mt-2 flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm text-foreground/75">
            <BrandMark className="size-8" />
            {rangeLabel}
          </span>
          <Link
            href="/atleta/semanas"
            aria-label="Fechar o resumo"
            className="grid size-11 place-items-center rounded-full text-foreground/75 transition-colors hover:bg-foreground/10 hover:text-foreground"
          >
            <XIcon className="size-5" />
          </Link>
        </div>
      </header>

      <main
        ref={stage}
        tabIndex={-1}
        aria-label={chapter.name}
        className="z-10 flex min-h-0 flex-1 overflow-x-hidden overflow-y-auto outline-none [mask-image:linear-gradient(to_bottom,black_calc(100%-1.75rem),transparent)]"
      >
        <div key={chapter.id} className="m-auto w-full max-w-6xl px-5 py-6 sm:px-10">
          {chapter.body}
        </div>
      </main>

      <footer className="z-10 flex items-center justify-between gap-3 px-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-8 sm:pb-6">
        <button
          type="button"
          onClick={() => go(-1)}
          disabled={index === 0}
          aria-label="Capítulo anterior"
          className="grid size-12 place-items-center rounded-full border border-foreground/15 transition-[background,opacity] hover:bg-foreground/10 disabled:pointer-events-none disabled:opacity-0"
        >
          <ArrowLeftIcon className="size-5" />
        </button>
        {index < last && (
          <button
            type="button"
            onClick={() => go(1)}
            className={cn(
              "flex h-12 items-center gap-2 rounded-full px-6 font-semibold transition-transform active:scale-[0.98]",
              index === 0
                ? "bg-primary text-primary-foreground shadow-[0_0_48px_-8px_var(--primary)] hover:scale-[1.03]"
                : "border border-foreground/15 hover:bg-foreground/10"
            )}
          >
            {index === 0 ? "Entrar em campo" : chapters[index + 1].name}
            <ArrowRightIcon className="size-4" />
          </button>
        )}
      </footer>

      {index > 0 && (
        <div key={`wipe-${index}`} aria-hidden className="week-wipe pointer-events-none absolute -inset-x-[25vh] inset-y-0 z-20 bg-primary" />
      )}

      <ShareStickerDrawer
        open={sharing}
        onOpenChange={setSharing}
        sticker={() => weekSticker(facts, report, rangeLabel)}
        description="Mostre a sua semana. A imagem é gerada no seu aparelho."
      />
    </div>
  )
}

/* ---------------------------------- Fundo ---------------------------------- */

function Backdrop({ photo, opening }: { photo?: Photo; opening: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      <div className={cn("absolute inset-0", opening && "week-lights")}>
        {(Object.keys(PHOTOS) as Photo[]).map((key) => (
          <Image
            key={key}
            src={PHOTOS[key].src}
            alt=""
            fill
            sizes="100vw"
            loading="eager"
            fetchPriority={key === "stadium" ? "high" : "low"}
            style={{ objectPosition: PHOTOS[key].position }}
            className={cn("object-cover transition-opacity duration-700", photo === key ? "opacity-100" : "opacity-0")}
          />
        ))}
      </div>
      <div className={cn("absolute inset-0 transition-colors duration-700", photo && !opening ? "bg-background/80" : "bg-background/35")} />
      <div className="absolute inset-0 bg-linear-to-b from-background/70 via-transparent to-background" />
      {!photo && (
        <>
          <div className="landing-grid absolute inset-0" />
          <div className="absolute -top-72 left-1/2 h-[36rem] w-[64rem] -translate-x-1/2 rounded-full bg-primary/12 blur-[120px]" />
        </>
      )}
      {opening && (
        <>
          <div className="week-beam absolute -top-10 left-[-12%] h-[95%] w-[62%] rotate-[-16deg]" />
          <div className="week-beam absolute -top-10 right-[-12%] h-[95%] w-[62%] rotate-[16deg]" style={{ animationDelay: "180ms" }} />
        </>
      )}
    </div>
  )
}

/* -------------------------------- Capítulos -------------------------------- */

function buildChapters({ facts: f, report: r, rangeLabel }: Props, onShare: () => void, onReplay: () => void): Chapter[] {
  const list: (Chapter | false)[] = [
    {
      id: "abertura",
      name: "Abertura",
      photo: "stadium",
      body: (
        <div className="text-center">
          <p className="week-in text-lg text-foreground/85 sm:text-xl" style={at(9)}>
            {f.firstName}, luzes acesas.
          </p>
          <h1 className="week-in mt-3 text-[clamp(3rem,11vw,8.5rem)] leading-[0.92] font-bold tracking-[-0.045em]" style={at(11)}>
            A sua semana
            <br />
            <span className="text-primary">está em campo</span>
          </h1>
          <p className="week-in mt-6 text-lg text-foreground/85 sm:text-xl" style={at(14)}>
            {rangeLabel}
          </p>
        </div>
      ),
    },
    { id: "placar", name: "O placar", photo: "run", body: <Scoreboard facts={f} report={r} /> },
    f.load.total > 0 && {
      id: "dias",
      name: "Dia a dia",
      body: (
        <>
          <Title>Sete dias, {f.training.trainingDays === 1 ? "um de treino" : `${f.training.trainingDays} de treino`}</Title>
          <div className="week-in mt-6 sm:mt-10" style={at(1)}>
            <WeekBars days={f.days} />
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            Altura = carga do dia (minutos × esforço de 1 a 10). Toque num dia para ver o que rolou.
          </p>
        </>
      ),
    },
    r.wins.length > 0 && {
      id: "ganhos",
      name: "Ganhos",
      photo: "gym",
      body: (
        <>
          <Title>O que você ganhou</Title>
          <div className="mt-8 sm:mt-12">
            <InsightList items={r.wins} tone="win" />
          </div>
        </>
      ),
    },
    f.load.total > 0 && { id: "evolucao", name: "Evolução", body: <Evolution facts={f} /> },
    f.sleep.nights > 0 && { id: "corpo", name: "Seu corpo", body: <Body facts={f} /> },
    r.losses.length > 0 && {
      id: "perdas",
      name: "Perdas",
      body: (
        <>
          <Title>Onde o jogo escapou</Title>
          <div className="mt-8 sm:mt-12">
            <InsightList items={r.losses} tone="loss" />
          </div>
        </>
      ),
    },
    r.learnings.length > 0 && {
      id: "aprendizados",
      name: "Aprendizados",
      photo: "sunset",
      body: (
        <>
          <Title>O que a semana ensinou sobre você</Title>
          <div className="mt-8 sm:mt-12">
            <InsightList items={r.learnings} tone="learn" />
          </div>
        </>
      ),
    },
    r.score !== null && { id: "nota", name: "A sua nota", body: <Score report={r} /> },
    { id: "treinador", name: "Palavra do treinador", photo: "stadium", body: <Coach paragraphs={r.coach} /> },
    { id: "missoes", name: "Próxima semana", body: <Missions report={r} onShare={onShare} onReplay={onReplay} /> },
  ]
  return list.filter((c): c is Chapter => !!c)
}

function Title({ children }: { children: ReactNode }) {
  return (
    <h2 className="week-in text-4xl leading-[1.02] font-bold tracking-[-0.035em] text-balance sm:text-5xl lg:text-6xl" style={at(0)}>
      {children}
    </h2>
  )
}

function Count({ value, digits = 0 }: { value: number; digits?: number }) {
  const n = useCountUp(value, true, 1500)
  return (
    <>
      <span aria-hidden>{n.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits })}</span>
      <span className="sr-only">{formatNumber(value, digits)}</span>
    </>
  )
}

type Stat = { label: string; value: number; digits?: number; unit?: string }

/** Os números que valem ser mostrados, do mais forte para o mais fraco. */
function weekStats(f: WeekFacts): Stat[] {
  const t = f.training
  const hours = t.minutes >= 60
  const tonnes = t.volumeKg >= 1000
  const all: (Stat | false)[] = [
    { label: t.sessions === 1 ? "treino" : "treinos", value: t.sessions },
    t.minutes > 0 && (hours ? { label: "treinando", value: t.minutes / 60, digits: 1, unit: "h" } : { label: "treinando", value: t.minutes, unit: "min" }),
    t.games > 0 && { label: t.games === 1 ? "jogo" : "jogos", value: t.games },
    t.volumeKg > 0 && (tonnes ? { label: "levantadas", value: t.volumeKg / 1000, digits: 1, unit: "t" } : { label: "levantados", value: t.volumeKg, unit: "kg" }),
    t.distanceKm >= 0.5 && { label: "em movimento", value: t.distanceKm, digits: 1, unit: "km" },
    t.kcal > 0 && { label: "queimadas", value: t.kcal, unit: "kcal" },
    t.maxHr !== null && { label: "pico do coração", value: t.maxHr, unit: "bpm" },
  ]
  return all.filter((s): s is Stat => !!s)
}

function Scoreboard({ facts, report }: Pick<Props, "facts" | "report">) {
  const stats = weekStats(facts).slice(0, 6)
  return (
    <>
      <h2 className="week-in text-[clamp(2.75rem,9vw,7rem)] leading-[0.94] font-bold tracking-[-0.045em]" style={at(0)}>
        {report.headline[0]}
        <br />
        <span className="text-primary">{report.headline[1]}</span>
      </h2>
      <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-7 sm:mt-14 sm:grid-cols-3 sm:gap-y-10">
        {stats.map((s, i) => (
          <div key={s.label} className="week-in flex flex-col-reverse" style={at(i + 2)}>
            <dt className="mt-1 text-base text-foreground/75 sm:text-lg">{s.label}</dt>
            <dd className="font-heading text-5xl leading-none font-bold tracking-tight sm:text-6xl lg:text-7xl">
              <Count value={s.value} digits={s.digits} />
              {s.unit && <span className="ml-1.5 text-[0.4em] font-medium tracking-normal text-foreground/70">{s.unit}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </>
  )
}

function Evolution({ facts: f }: { facts: WeekFacts }) {
  const { weeks } = f.load
  const max = Math.max(1, ...weeks.map((w) => w.total))
  const change = f.load.prev > 0 ? Math.round(((f.load.total - f.load.prev) / f.load.prev) * 100) : null
  const weightDelta = f.weight?.before != null ? f.weight.now - f.weight.before : null
  return (
    <>
      <Title>
        {change === null
          ? "Sua linha de evolução começou"
          : change > 0
            ? `Você treinou ${change}% mais que na semana passada`
            : change < 0
              ? `Carga ${Math.abs(change)}% menor que na semana passada`
              : "Mesmo ritmo da semana passada"}
      </Title>
      <div className={cn("mt-8 grid gap-10 sm:mt-12", f.lifts.length > 0 && "lg:grid-cols-2 lg:gap-16")}>
        <figure className="week-in" style={at(1)}>
          <figcaption className="text-foreground/75">Carga das últimas 8 semanas, em UA</figcaption>
          <ol className="mt-4 flex h-48 items-end justify-between gap-2 sm:h-56">
            {weeks.map((w, i) => {
              const current = i === weeks.length - 1
              return (
                <li key={w.start} title={`Semana de ${dayMonthLabel(w.start)}: ${formatNumber(w.total, 0)} UA`} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                  <span className="sr-only">
                    Semana de {dayMonthLabel(w.start)}: {formatNumber(w.total, 0)} UA
                  </span>
                  <span aria-hidden className={cn("text-xs sm:text-sm", current ? "font-semibold" : "text-muted-foreground")}>
                    {w.total ? formatNumber(w.total, 0) : ""}
                  </span>
                  <span
                    aria-hidden
                    className={cn("week-grow w-full max-w-9 rounded-t-[4px]", current ? "bg-primary" : "bg-foreground/25")}
                    style={{ height: `${Math.max(1.5, (w.total / max) * 72)}%`, ...at(i) }}
                  />
                  <span aria-hidden className="text-2xs text-muted-foreground sm:text-xs">
                    {dayMonthLabel(w.start)}
                  </span>
                </li>
              )
            })}
          </ol>
        </figure>

        {f.lifts.length > 0 && (
          <div className="week-in" style={at(3)}>
            <p className="text-foreground/75">Força máxima estimada, contra as 4 semanas anteriores</p>
            <ul className="mt-3 divide-y divide-foreground/12">
              {f.lifts.map((l) => {
                const delta = Math.round((l.e1rm - l.before) * 10) / 10
                return (
                  <li key={l.name} className="flex items-baseline justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{l.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatNumber(l.loadKg)} kg × {l.reps}
                      </p>
                    </div>
                    <p className="shrink-0 text-right">
                      <span className="font-heading text-2xl font-bold">{formatNumber(l.e1rm, 0)} kg</span>
                      <span className={cn("ml-2 inline-block w-14 text-sm tabular-nums", delta > 0 ? "text-primary" : "text-muted-foreground")}>
                        {delta === 0 ? "igual" : signed(delta, 1)}
                      </span>
                    </p>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
      {f.weight && (
        <p className="week-in mt-8 text-foreground/75" style={at(5)}>
          Peso: <strong className="text-foreground">{formatNumber(f.weight.now)} kg</strong>
          {weightDelta !== null && ` (${Math.abs(weightDelta) < 0.05 ? "estável" : `${signed(weightDelta, 1)} kg`} desde o registro anterior)`}
        </p>
      )}
    </>
  )
}

function Body({ facts: f }: { facts: WeekFacts }) {
  const { target, avg, prevAvg } = f.sleep
  const scale = Math.max(target * 1.15, ...f.days.map((d) => d.sleepMin ?? 0))
  const vitals = [
    f.body.hrv !== null && {
      label: "VFC média",
      value: `${Math.round(f.body.hrv)} ms`,
      note:
        f.body.hrvStatus === "low"
          ? "Abaixo da sua faixa normal"
          : f.body.hrvStatus === "high"
            ? "Acima da sua faixa normal"
            : f.body.hrvStatus === "normal"
              ? "Dentro da sua faixa normal"
              : "Ainda conhecendo a sua faixa",
    },
    f.body.rhr !== null && {
      label: "FC de repouso",
      value: `${Math.round(f.body.rhr)} bpm`,
      note: f.body.rhrPrev !== null ? `Semana anterior: ${Math.round(f.body.rhrPrev)} bpm` : "Média da semana",
    },
    f.water.logged > 0 && {
      label: "Meta de água",
      value: `${f.water.reached} de 7`,
      note: f.water.avgMl ? `Média de ${formatNumber(f.water.avgMl / 1000)} L nos dias registrados` : "Dias batidos",
    },
    {
      label: "Recuperação ativa",
      value: formatMinutes(f.recovery.done),
      note: `Meta de ${formatMinutes(f.recovery.goal)}`,
    },
  ].filter((v): v is { label: string; value: string; note: string } => !!v)

  return (
    <>
      <Title>{avg !== null ? `${formatSleep(avg)} de sono por noite` : "Como o corpo respondeu"}</Title>
      <div className="mt-8 grid gap-10 sm:mt-12 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
        <figure className="week-in" style={at(1)}>
          <figcaption className="text-foreground/75">
            {prevAvg !== null && avg !== null && avg !== prevAvg
              ? `${Math.abs(avg - prevAvg)} min ${avg > prevAvg ? "a mais" : "a menos"} que na semana anterior`
              : "Cada noite, pelo dia em que você acordou"}
          </figcaption>
          <div className="relative mt-4">
            <ol className="flex h-48 items-end justify-between gap-2 sm:h-56">
              {f.days.map((d, i) => (
                <li key={d.key} className="flex h-full flex-1 flex-col items-center justify-end">
                  <span className="sr-only">
                    {d.day}: {d.sleepMin ? formatSleep(d.sleepMin) : "sem registro"}
                  </span>
                  <span
                    aria-hidden
                    className={cn("week-grow w-full max-w-9 rounded-t-[4px]", d.sleepMin === null ? "bg-foreground/10" : d.sleepMin >= target ? "bg-primary" : "bg-foreground/35")}
                    style={{ height: `${d.sleepMin === null ? 1.5 : (d.sleepMin / scale) * 100}%`, ...at(i) }}
                  />
                </li>
              ))}
            </ol>
            <div aria-hidden className="absolute inset-x-0 border-t-[1.5px] border-dashed border-foreground/60" style={{ bottom: `${(target / scale) * 100}%` }}>
              <span className="absolute right-0 bottom-1 rounded bg-background/80 px-1.5 text-sm">Meta {formatSleep(target)}</span>
            </div>
          </div>
          <div aria-hidden className="mt-2 flex justify-between gap-2 text-center text-xs text-muted-foreground sm:text-sm">
            {f.days.map((d) => (
              <span key={d.key} className="flex-1">
                {d.day}
                <br />
                <span className="text-foreground/85">{d.sleepMin ? formatSleep(d.sleepMin) : "—"}</span>
              </span>
            ))}
          </div>
        </figure>
        <dl className="grid grid-cols-2 content-center gap-x-6 gap-y-7 lg:gap-y-10">
          {vitals.map((v, i) => (
            <div key={v.label} className="week-in" style={at(i + 3)}>
              <dt className="text-foreground/75">{v.label}</dt>
              <dd className="mt-1 font-heading text-3xl font-bold tracking-tight sm:text-4xl">{v.value}</dd>
              <dd className="mt-1 text-sm text-muted-foreground">{v.note}</dd>
            </div>
          ))}
        </dl>
      </div>
    </>
  )
}

/** Traços do A′ que saem do anel quando a semana foi forte (posições fixas, iguais em toda visita). */
const SPARKS = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2 + (i % 3) * 0.14
  const reach = 190 + ((i * 53) % 150)
  return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach, r: ((i * 47) % 120) - 60, d: (i % 5) * 60, size: 16 + ((i * 7) % 16) }
})

function Score({ report: r }: { report: WeekReport }) {
  const score = r.score!
  const strong = score >= 70
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[auto_1fr] lg:gap-20">
      <div className="relative mx-auto">
        {strong &&
          SPARKS.map((s, i) => (
            <svg
              key={i}
              aria-hidden
              viewBox="69 13 27 37"
              width={s.size}
              className="week-spark absolute top-1/2 left-1/2 opacity-0"
              style={{ "--x": `${s.x}px`, "--y": `${s.y}px`, "--r": `${s.r}deg`, "--d": s.d } as CSSProperties}
            >
              <path d={MARK_PRIME} className="fill-primary" />
            </svg>
          ))}
        <ScoreRing
          score={score}
          size={300}
          stroke={22}
          color={score >= 55 ? "var(--primary)" : "var(--warning)"}
          label={`Nota da semana: ${score} de 100`}
          numberClassName="text-6xl tracking-tighter sm:text-8xl"
          className="max-h-[44vw] max-w-[44vw] sm:max-h-[62vw] sm:max-w-[62vw]"
        />
      </div>
      <div>
        <Title>{r.verdict}</Title>
        <ul className="mt-6 flex flex-col gap-5 sm:mt-8">
          {r.pillars.map((p, i) => (
            <li key={p.key} className="week-in" style={at(i + 2)}>
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-lg font-semibold">{p.label}</span>
                <span className="font-heading text-lg font-bold">{p.score ?? "—"}</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-foreground/12">
                <div className={cn("week-fill h-full rounded-full", (p.score ?? 0) >= 55 ? "bg-primary" : "bg-warning")} style={{ width: `${p.score ?? 0}%`, ...at(i) }} />
              </div>
              <p className="mt-1.5 text-sm text-muted-foreground">{p.note}</p>
            </li>
          ))}
        </ul>
        {r.pillars.some((p) => p.score === null) && (
          <p className="mt-5 text-sm text-muted-foreground">Pilar sem dados fica fora da nota.</p>
        )}
      </div>
    </div>
  )
}

function Coach({ paragraphs }: { paragraphs: string[] }) {
  const words = paragraphs.map((p) => p.split(" "))
  const offsets = words.map((_, i) => words.slice(0, i).reduce((a, w) => a + w.length, 0) + i * 10)
  return (
    <div className="mx-auto max-w-3xl">
      <h2 className="week-in flex items-center gap-3 text-lg font-medium text-primary sm:text-xl" style={at(0)}>
        <BrandMark className="size-9" />
        Palavra do treinador
      </h2>
      {/* O leitor de tela lê a frase inteira; as palavras soltas são só a animação. */}
      <div className="sr-only">
        {paragraphs.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
      <div aria-hidden className="mt-6 flex flex-col gap-5 sm:gap-7">
        {words.map((list, i) => (
          <p
            key={i}
            className={cn(
              "text-pretty",
              i === 0 ? "font-heading text-2xl leading-snug font-bold tracking-tight sm:text-4xl sm:leading-[1.18]" : "text-lg leading-relaxed text-foreground/85 sm:text-xl"
            )}
          >
            {list.map((w, j) => (
              <span key={j}>
                <span className="week-word" style={at(offsets[i] + j)}>
                  {w}
                </span>{" "}
              </span>
            ))}
          </p>
        ))}
      </div>
    </div>
  )
}

function Missions({ report: r, onShare, onReplay }: { report: WeekReport; onShare: () => void; onReplay: () => void }) {
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:items-center lg:gap-20">
      <div>
        <Title>{r.missions.length === 1 ? "Uma missão" : `${["", "", "Duas", "Três"][r.missions.length]} missões`} para a próxima semana</Title>
        <div className="week-in mt-8 hidden flex-wrap gap-3 lg:flex" style={at(5)}>
          <EndActions onShare={onShare} onReplay={onReplay} />
        </div>
      </div>
      <ol className="divide-y divide-foreground/12 border-y border-foreground/12">
        {r.missions.map((m, i) => (
          <li key={m.key} className="week-in flex items-start gap-4 py-5 sm:gap-6 sm:py-6" style={at(i + 1)}>
            <span className="grid size-11 shrink-0 -skew-x-[9deg] place-items-center rounded-md bg-primary text-primary-foreground">
              <InsightIcon icon={m.icon} className="size-5 skew-x-[9deg]" />
            </span>
            <div>
              <h3 className="text-xl leading-snug font-bold text-balance sm:text-2xl">{m.title}</h3>
              <p className="mt-1 text-foreground/70">{m.detail}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="week-in flex flex-wrap gap-3 lg:hidden" style={at(5)}>
        <EndActions onShare={onShare} onReplay={onReplay} />
      </div>
    </div>
  )
}

function EndActions({ onShare, onReplay }: { onShare: () => void; onReplay: () => void }) {
  return (
    <>
      <button
        type="button"
        onClick={onShare}
        className="flex h-12 items-center gap-2 rounded-full bg-primary px-6 font-semibold text-primary-foreground shadow-[0_0_48px_-8px_var(--primary)] transition-transform hover:scale-[1.03] active:scale-[0.98]"
      >
        <Share2Icon className="size-4" />
        Compartilhar minha semana
      </button>
      <button
        type="button"
        onClick={onReplay}
        className="flex h-12 items-center gap-2 rounded-full border border-foreground/15 px-5 font-semibold transition-colors hover:bg-foreground/10"
      >
        <RotateCcwIcon className="size-4" />
        Rever
      </button>
    </>
  )
}

/* ------------------------------ Compartilhar ------------------------------ */

function weekSticker(f: WeekFacts, r: WeekReport, rangeLabel: string): WeekSticker {
  const pr = f.prs[0]
  // Perdas e dados do corpo ficam só com o atleta: a imagem é para o mundo.
  return {
    kind: "week",
    headline: r.headline,
    score: r.score,
    verdict: r.verdict,
    days: f.days.map(({ day, gym, football, other }) => ({ day, gym, football, other })),
    stats: weekStats(f)
      .filter((s) => s.unit !== "bpm")
      .slice(0, 4)
      .map((s) => ({ label: s.label, value: formatNumber(s.value, s.digits ?? 0), unit: s.unit })),
    highlight: pr ? `Recorde: ${pr.name} · ${formatNumber(pr.loadKg)} kg × ${pr.reps}` : null,
    dateLabel: rangeLabel,
  }
}
