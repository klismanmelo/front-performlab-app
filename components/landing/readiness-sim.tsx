"use client"

import { useState } from "react"
import { HeartPulseIcon, MoonIcon, ActivityIcon, ZapIcon, FlameIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { useCountUp } from "./use-in-view"

/*
 * Simulação simplificada da Prontidão para a landing page. Usa os mesmos pesos
 * de lib/readiness.ts (VFC 30%, FC de repouso 20%, sono 25%, energia 15%,
 * dor 15%) e os mesmos cortes do veredito e do dia de jogo, mas troca a
 * comparação com os 60 dias do atleta por valores fixos.
 */
const WEIGHTS = { hrv: 0.3, rhr: 0.2, sleep: 0.25, energy: 0.15, soreness: 0.15 }
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

const HRV_OPTIONS = [
  { key: "low", label: "Abaixo", z: -2 },
  { key: "normal", label: "No normal", z: 0 },
  { key: "high", label: "Acima", z: 1.2 },
] as const

const SORENESS = ["Nenhuma", "Leve", "Moderada", "Forte"]
const ENERGY = ["Muito baixa", "Baixa", "Ok", "Boa", "Ótima"]

const GAME = [
  { min: 85, label: "Craque da partida" },
  { min: 70, label: "Excelente pra jogar" },
  { min: 55, label: "Bom pra jogar" },
  { min: 35, label: "Cuidado ao jogar" },
  { min: 0, label: "Não jogar" },
]

export function ReadinessSim() {
  const [sleep, setSleep] = useState(7.5)
  const [hrv, setHrv] = useState<(typeof HRV_OPTIONS)[number]["key"]>("normal")
  const [rhr, setRhr] = useState(0)
  const [energy, setEnergy] = useState(4)
  const [soreness, setSoreness] = useState(1)

  const hrvZ = HRV_OPTIONS.find((o) => o.key === hrv)!.z
  const values = {
    hrv: clamp01(0.75 + 0.15 * hrvZ),
    rhr: clamp01(0.75 - 0.05 * rhr),
    sleep: clamp01(0.75 + 0.2 * (sleep - 7.5)),
    energy: (energy - 1) / 4,
    soreness: 1 - soreness / 3,
  }
  const score = Math.round(
    (Object.keys(WEIGHTS) as (keyof typeof WEIGHTS)[]).reduce((a, k) => a + values[k] * WEIGHTS[k], 0) * 100
  )
  const shown = useCountUp(score, true, 500)

  const verdict =
    score >= 60
      ? { label: "Treinar forte", tip: "Bom dia para intensidade, treino pesado ou jogo.", tone: "good" }
      : score >= 40
        ? { label: "Treinar leve", tip: "Técnica, mobilidade e cardio leve.", tone: "warn" }
        : { label: "Descansar", tip: "Recuperação ativa e prioridade para o sono.", tone: "bad" }
  const game = GAME.find((g) => score >= g.min)!
  const color =
    verdict.tone === "good" ? "var(--primary)" : verdict.tone === "warn" ? "var(--warning)" : "var(--destructive)"

  const size = 200
  const stroke = 16
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r

  return (
    <div className="grid gap-6 rounded-3xl border bg-card/70 p-5 backdrop-blur sm:p-8 lg:grid-cols-[1fr_1.1fr] lg:gap-10">
      <div className="flex flex-col items-center justify-center gap-5 text-center">
        <div className="relative" style={{ width: size, height: size }}>
          <div
            className="absolute inset-4 rounded-full blur-2xl transition-colors duration-500"
            style={{ background: color, opacity: 0.18 }}
          />
          <svg viewBox={`0 0 ${size} ${size}`} className="relative size-full -rotate-90" role="img" aria-label={`Prontidão ${score} de 100`}>
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={color}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={c * (1 - shown / 100)}
              style={{ transition: "stroke 400ms" }}
            />
          </svg>
          <div className="absolute inset-0 grid place-items-center">
            <div>
              <div className="font-heading text-6xl font-bold tabular-nums" aria-live="polite">
                {Math.round(shown)}
              </div>
              <div className="text-xs tracking-[0.2em] text-muted-foreground uppercase">de 100</div>
            </div>
          </div>
        </div>
        <div>
          <div className="text-xs font-semibold tracking-[0.2em] uppercase" style={{ color }}>
            Veredito do dia
          </div>
          <div className="mt-1 font-heading text-3xl font-bold">{verdict.label}</div>
          <p className="mt-1 text-sm text-muted-foreground">{verdict.tip}</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border bg-background/60 px-4 py-2 text-sm">
          <span className="size-2 rounded-full bg-football" />
          Dia de jogo: <strong className="font-semibold">{game.label}</strong>
        </div>
      </div>

      <div className="flex flex-col gap-5">
        <Control icon={<MoonIcon />} label="Sono da última noite" value={`${fmtHours(sleep)}`}>
          <input
            type="range"
            min={4}
            max={9.5}
            step={0.25}
            value={sleep}
            onChange={(e) => setSleep(Number(e.target.value))}
            className="landing-range"
            aria-label="Horas de sono"
          />
        </Control>

        <Control icon={<ActivityIcon />} label="VFC da noite (contra o seu normal)" value={HRV_OPTIONS.find((o) => o.key === hrv)!.label}>
          <Segmented options={HRV_OPTIONS.map((o) => ({ value: o.key, label: o.label }))} value={hrv} onChange={setHrv} />
        </Control>

        <Control
          icon={<HeartPulseIcon />}
          label="FC de repouso (contra a sua média)"
          value={rhr === 0 ? "Na média" : `${rhr > 0 ? "+" : "−"}${Math.abs(rhr)} bpm`}
        >
          <input
            type="range"
            min={-4}
            max={10}
            step={1}
            value={rhr}
            onChange={(e) => setRhr(Number(e.target.value))}
            className="landing-range"
            aria-label="Diferença da FC de repouso"
          />
        </Control>

        <Control icon={<ZapIcon />} label="Energia no check-in" value={ENERGY[energy - 1]}>
          <input
            type="range"
            min={1}
            max={5}
            step={1}
            value={energy}
            onChange={(e) => setEnergy(Number(e.target.value))}
            className="landing-range"
            aria-label="Energia"
          />
        </Control>

        <Control icon={<FlameIcon />} label="Dor muscular" value={SORENESS[soreness]}>
          <Segmented
            options={SORENESS.map((label, i) => ({ value: i, label }))}
            value={soreness}
            onChange={setSoreness}
          />
        </Control>

        <p className="text-xs leading-relaxed text-muted-foreground">
          Simulação com os mesmos pesos do app: VFC 30%, sono 25%, FC de repouso 20%, energia 15% e dor 15%. No
          Prime Atleta, cada sinal é comparado com o seu próprio normal dos últimos 60 dias, e a carga da semana
          (ACWR, monotonia) também pode baixar o veredito.
        </p>
      </div>
    </div>
  )
}

function fmtHours(h: number) {
  const hh = Math.floor(h)
  const mm = Math.round((h - hh) * 60)
  return `${hh}h${mm ? String(mm).padStart(2, "0") : ""}`
}

function Control({
  icon,
  label,
  value,
  children,
}: {
  icon: React.ReactNode
  label: string
  value: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="flex items-center gap-2 text-muted-foreground [&_svg]:size-4 [&_svg]:text-primary">
          {icon}
          {label}
        </span>
        <span className="font-semibold tabular-nums">{value}</span>
      </div>
      {children}
    </div>
  )
}

function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-muted p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={o.value === value}
          className={cn(
            "rounded-lg px-2 py-1.5 text-xs font-medium transition-colors sm:text-sm",
            o.value === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
