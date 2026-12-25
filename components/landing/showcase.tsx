"use client"

import { useState } from "react"
import Image from "next/image"

import { cn } from "@/lib/utils"

type Shot = { src: string; w: number; h: number; alt: string }

const TABS: {
  key: string
  label: string
  title: string
  text: string
  desktop?: Shot
  phone?: Shot
}[] = [
  {
    key: "painel",
    label: "Painel",
    title: "Tudo do seu dia numa tela",
    text: "Prontidão de 0 a 100, carga contra o seu normal, sono, água e as últimas sessões. Os números do relógio aparecem marcados, para você saber o que foi medido e o que é estimativa.",
    desktop: { src: "/landing/print-painel.webp", w: 1600, h: 1125, alt: "Painel do Prime Atleta com prontidão, dia de jogo e plano de água" },
  },
  {
    key: "jogo",
    label: "Dia de jogo",
    title: "“Tenho jogo”: veredito e plano de água",
    text: "Avise que tem jogo e o app cruza sono, VFC, carga e dor para dar o veredito, com cuidados e um plano de hidratação que dá check sozinho conforme você registra a água.",
    desktop: { src: "/landing/print-agua-jogo.webp", w: 1400, h: 833, alt: "Dia de jogo com etapas da água" },
    phone: { src: "/landing/print-jogo-celular.webp", w: 600, h: 1641, alt: "Veredito do dia de jogo no celular" },
  },
  {
    key: "watch",
    label: "Treinos do Watch",
    title: "Treinou com o relógio? Já está aqui",
    text: "Futebol, corrida, natação, pedal ou academia: o treino do Apple Watch entra no histórico com FC, distância, calorias e a curva de frequência cardíaca, sem digitar nada.",
    desktop: { src: "/landing/print-watch.webp", w: 1600, h: 1225, alt: "Treino de futebol importado do Apple Watch" },
    phone: { src: "/landing/print-historico-celular.webp", w: 390, h: 840, alt: "Histórico de treinos no celular" },
  },
  {
    key: "sono",
    label: "Sono",
    title: "Sono e recuperação, explicados",
    text: "Horas, eficiência e fases da noite, com a dívida de sono da semana e faixas que dizem o que fazer hoje.",
    phone: { src: "/landing/print-sono-celular.webp", w: 390, h: 775, alt: "Card de sono no celular" },
  },
  {
    key: "recuperacao",
    label: "Recuperação ativa",
    title: "Yoga e mobilidade com meta própria",
    text: "Uma meta semanal que cresce com os jogos e os treinos mais pesados. Registre em um toque ou deixe o relógio registrar.",
    desktop: { src: "/landing/print-recuperacao.webp", w: 1088, h: 410, alt: "Card de recuperação ativa" },
  },
]

export function Showcase() {
  const [active, setActive] = useState(TABS[0].key)
  const tab = TABS.find((t) => t.key === active)!

  return (
    <div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActive(t.key)}
            aria-pressed={t.key === active}
            className={cn(
              "shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors",
              t.key === active
                ? "border-primary bg-primary text-primary-foreground"
                : "text-muted-foreground hover:border-foreground/30 hover:text-foreground"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div key={tab.key} className="landing-pop mt-8 grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="lg:order-1">
          <h3 className="font-heading text-2xl font-bold sm:text-3xl">{tab.title}</h3>
          <p className="mt-3 leading-relaxed text-muted-foreground">{tab.text}</p>
        </div>

        <div className="relative lg:order-2">
          {tab.desktop && (
            <div className={cn("overflow-hidden rounded-2xl border bg-card shadow-2xl shadow-black/50", tab.phone && "lg:mr-24")}>
              <div className="flex items-center gap-1.5 border-b bg-muted/50 px-3 py-2">
                <span className="size-2.5 rounded-full bg-destructive/70" />
                <span className="size-2.5 rounded-full bg-warning/70" />
                <span className="size-2.5 rounded-full bg-success/70" />
              </div>
              <Image
                src={tab.desktop.src}
                alt={tab.desktop.alt}
                width={tab.desktop.w}
                height={tab.desktop.h}
                sizes="(min-width: 1024px) 60vw, 100vw"
                className="h-auto w-full"
              />
            </div>
          )}
          {tab.phone && (
            <div
              className={cn(
                tab.desktop
                  ? "absolute -bottom-6 right-0 hidden w-40 lg:block xl:w-48"
                  : "mx-auto w-56 sm:w-64"
              )}
            >
              <PhoneFrame shot={tab.phone} />
            </div>
          )}
          {tab.phone && tab.desktop && (
            <div className="mx-auto mt-6 w-48 lg:hidden">
              <PhoneFrame shot={tab.phone} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export function PhoneFrame({ shot, className }: { shot: Shot; className?: string }) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[2rem] border-[6px] border-zinc-800 bg-black shadow-2xl shadow-black/60 ring-1 ring-white/10",
        className
      )}
    >
      <div className="absolute top-1.5 left-1/2 z-10 h-4 w-14 -translate-x-1/2 rounded-full bg-black" />
      <Image src={shot.src} alt={shot.alt} width={shot.w} height={shot.h} sizes="16rem" className="h-auto w-full" />
    </div>
  )
}
