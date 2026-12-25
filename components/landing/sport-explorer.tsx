"use client"

import { useState } from "react"
import Image from "next/image"
import { BikeIcon, CheckIcon, DumbbellIcon, FlowerIcon, FootprintsIcon, GoalIcon, WavesIcon } from "lucide-react"

import { cn } from "@/lib/utils"

const SPORTS = [
  {
    key: "futebol",
    name: "Futebol",
    icon: GoalIcon,
    photo: "/landing/foto-futebol.webp",
    tagline: "O jogo manda na semana.",
    points: [
      "Distância, sprints e arrancadas de cada jogo, a partir do GPS do relógio",
      "Veredito do dia de jogo em 5 níveis, de “Não jogar” a “Craque da partida”",
      "Plano de água para antes, durante e depois da partida",
      "Nada de perna pesada nas 48 h antes do jogo",
    ],
  },
  {
    key: "corrida",
    name: "Corrida",
    icon: FootprintsIcon,
    photo: "/landing/foto-corrida-rua.webp",
    tagline: "Cada tiro conta na carga da semana.",
    points: [
      "Pace, frequência cardíaca e zonas de cada sessão",
      "Intervalados e tiros curtos pensados para quem também joga",
      "Esforço relativo comparado com os 7 dias anteriores",
      "A corrida do relógio entra no histórico sem digitar nada",
    ],
  },
  {
    key: "natacao",
    name: "Natação",
    icon: WavesIcon,
    photo: "/landing/foto-natacao.webp",
    tagline: "Cardio forte, sem impacto.",
    points: [
      "O treino de natação do Apple Watch chega sozinho ao histórico",
      "Duração, FC média e máxima e calorias",
      "Somada à carga dos outros esportes, sem contar duas vezes",
      "Boa escolha para os dias perto do jogo",
    ],
  },
  {
    key: "musculacao",
    name: "Musculação",
    icon: DumbbellIcon,
    photo: "/landing/foto-musculacao.webp",
    tagline: "Força para jogar e para manter o shape.",
    points: [
      "Registro série a série: carga, repetições e descanso",
      "O que você fez da última vez em cada exercício, na hora",
      "1RM estimado, recordes e medidas na tela de Evolução",
      "Mais de 140 exercícios explicados em português",
    ],
  },
  {
    key: "ciclismo",
    name: "Ciclismo",
    icon: BikeIcon,
    photo: "/landing/foto-ciclismo.webp",
    tagline: "Pedal longo sem estragar o jogo.",
    points: [
      "Pedal do relógio ou do Strava no mesmo histórico",
      "Distância, FC e esforço relativo",
      "Entra na conta da carga da semana contra o seu normal",
      "Avisa quando a semana ficou pesada demais",
    ],
  },
  {
    key: "yoga",
    name: "Yoga",
    icon: FlowerIcon,
    photo: "/landing/foto-yoga.webp",
    tagline: "Recuperar também é treinar.",
    points: [
      "Meta semanal de recuperação ativa: 60 min, mais um extra por jogo",
      "Yoga, alongamento, mobilidade e respiração",
      "Registro rápido: +10, +15 ou +20 min",
      "Fica fora da carga: recuperar não conta como cansaço",
    ],
  },
] as const

export function SportExplorer() {
  const [active, setActive] = useState<(typeof SPORTS)[number]["key"]>("futebol")
  const sport = SPORTS.find((s) => s.key === active)!

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-10">
      <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border bg-card lg:aspect-auto lg:min-h-[30rem]">
        {SPORTS.map((s) => (
          <Image
            key={s.key}
            src={s.photo}
            alt={s.name}
            fill
            sizes="(min-width: 1024px) 60vw, 100vw"
            className={cn(
              "object-cover transition-[opacity,scale] duration-700 ease-out",
              s.key === active ? "scale-100 opacity-100" : "scale-105 opacity-0"
            )}
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8">
          <div className="font-heading text-4xl font-bold sm:text-6xl">{sport.name}</div>
          <div className="mt-1 text-lg text-primary">{sport.tagline}</div>
        </div>
      </div>

      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-3 gap-2">
          {SPORTS.map((s) => {
            const Icon = s.icon
            const on = s.key === active
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => setActive(s.key)}
                aria-pressed={on}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 text-xs font-medium transition-all sm:text-sm",
                  on
                    ? "border-primary bg-primary/15 text-foreground"
                    : "text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                )}
              >
                <Icon className={cn("size-5", on && "text-primary")} />
                {s.name}
              </button>
            )
          })}
        </div>

        <ul key={sport.key} className="flex flex-col gap-3">
          {sport.points.map((p, i) => (
            <li
              key={p}
              className="landing-pop flex gap-3 rounded-2xl border bg-card/60 p-4 text-sm leading-relaxed"
              style={{ animationDelay: `${i * 70}ms` }}
            >
              <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                <CheckIcon className="size-3.5" />
              </span>
              {p}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
