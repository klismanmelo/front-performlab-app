import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import {
  ActivityIcon,
  ArrowRightIcon,
  BikeIcon,
  ChevronDownIcon,
  DropletsIcon,
  DumbbellIcon,
  FlaskConicalIcon,
  FlowerIcon,
  FootprintsIcon,
  GaugeIcon,
  GoalIcon,
  HeartPulseIcon,
  MoonIcon,
  ShieldCheckIcon,
  SmartphoneIcon,
  SparklesIcon,
  WatchIcon,
  WavesIcon,
} from "lucide-react"

import { Brand } from "@/components/app/brand"
import { Reveal } from "@/components/landing/reveal"
import { ReadinessSim } from "@/components/landing/readiness-sim"
import { RotatingWord } from "@/components/landing/rotating-word"
import { ScoreRing } from "@/components/landing/score-ring"
import { Showcase } from "@/components/landing/showcase"
import { SportExplorer } from "@/components/landing/sport-explorer"
import { WeekPlanner } from "@/components/landing/week-planner"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: "Prime Atleta · Performance para quem pratica mais de um esporte",
  description:
    "Seus treinos direto do smartwatch, uma nota de prontidão de 0 a 100 todo dia e uma semana organizada em torno do futebol, da corrida, da academia e de tudo o que você ama praticar.",
}

const SPORT_WORDS = ["futebol", "corrida", "natação", "musculação", "ciclismo", "yoga"]

const MARQUEE = [
  { icon: GoalIcon, label: "Futebol" },
  { icon: FootprintsIcon, label: "Corrida" },
  { icon: WavesIcon, label: "Natação" },
  { icon: DumbbellIcon, label: "Musculação" },
  { icon: BikeIcon, label: "Ciclismo" },
  { icon: FlowerIcon, label: "Yoga" },
  { icon: HeartPulseIcon, label: "VFC" },
  { icon: MoonIcon, label: "Sono" },
  { icon: DropletsIcon, label: "Água" },
  { icon: GaugeIcon, label: "Prontidão" },
]

const btnPrimary =
  "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 font-semibold text-primary-foreground shadow-[0_0_40px_-8px_var(--primary)] transition-all hover:scale-[1.03] hover:bg-primary/90 active:scale-100"
const btnGhost =
  "inline-flex h-12 items-center justify-center gap-2 rounded-full border border-foreground/15 bg-background/40 px-6 font-semibold backdrop-blur transition-colors hover:bg-foreground/10"

export default function ConhecaPage() {
  return (
    <div className="landing relative overflow-x-clip">
      <Header />
      <Hero />
      <Marquee />
      <HowItWorks />
      <Sports />
      <Readiness />
      <Week />
      <Product />
      <Share />
      <Science />
      <Faq />
      <FinalCta />
      <Footer />
    </div>
  )
}

/* ---------------------------------- Topo ---------------------------------- */

function Header() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 pt-[env(safe-area-inset-top)]">
      <div className="mx-3 mt-3 flex max-w-6xl items-center justify-between gap-3 rounded-full border border-white/10 bg-background/70 py-2 pr-2 pl-4 backdrop-blur-xl sm:mx-4 lg:px-5 min-[1184px]:mx-auto">
        <Link href="/conheca" aria-label="Prime Atleta" className="shrink-0">
          <Brand className="text-base" />
        </Link>
        <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
          <a href="#como-funciona" className="hover:text-foreground">Como funciona</a>
          <a href="#esportes" className="hover:text-foreground">Esportes</a>
          <a href="#prontidao" className="hover:text-foreground">Prontidão</a>
          <a href="#app" className="hover:text-foreground">O app</a>
          <a href="#perguntas" className="hover:text-foreground">Perguntas</a>
        </nav>
        <div className="flex items-center gap-1.5">
          <Link href="/entrar" className="rounded-full px-3 py-1.5 text-sm font-medium hover:bg-foreground/10">
            Entrar
          </Link>
          <Link
            href="/cadastro"
            className="rounded-full bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Criar conta
          </Link>
        </div>
      </div>
    </header>
  )
}

function Hero() {
  return (
    <section className="relative isolate pt-28 pb-16 sm:pt-36 lg:pb-24">
      <div className="landing-grid pointer-events-none absolute inset-0 -z-10" />
      <div className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-[40rem] w-[60rem] -translate-x-1/2 rounded-full bg-primary/15 blur-[120px]" />

      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 md:px-8 lg:grid-cols-[1.05fr_1fr]">
        <div>
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <SparklesIcon className="size-3.5" />
              Para quem ama praticar mais de um esporte
            </span>
          </Reveal>
          <Reveal delay={80}>
            <h1 className="mt-5 text-5xl leading-[1.02] font-bold sm:text-6xl lg:text-7xl">
              Para quem ama
              <br />
              <RotatingWord words={SPORT_WORDS} />
              <br />
              e mais um esporte.
            </h1>
          </Reveal>
          <Reveal delay={160}>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
              Do seu pulso para o seu painel: o Prime Atleta puxa os treinos direto do smartwatch, dá uma nota de prontidão de{" "}
              <strong className="text-foreground">0 a 100</strong> todo dia e organiza a semana em torno de todos os
              esportes que você pratica. Você treina. O relógio grava. O app entende.
            </p>
          </Reveal>
          <Reveal delay={240}>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/cadastro" className={btnPrimary}>
                Começar agora <ArrowRightIcon className="size-4" />
              </Link>
              <a href="#prontidao" className={btnGhost}>
                Testar a nota de prontidão
              </a>
            </div>
          </Reveal>
          <Reveal delay={320}>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5"><WatchIcon className="size-4 text-primary" /> Apple Watch</span>
              <span className="flex items-center gap-1.5"><HeartPulseIcon className="size-4 text-primary" /> Apple Health</span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-strava" /> Strava
              </span>
            </div>
          </Reveal>
        </div>

        <HeroCollage />
      </div>
    </section>
  )
}

function HeroCollage() {
  return (
    <Reveal delay={200} className="relative mx-auto w-full max-w-lg lg:max-w-none">
      <div className="relative grid grid-cols-6 grid-rows-6 gap-3" style={{ aspectRatio: "1 / 1.02" }}>
        <PhotoTile src="/landing/foto-futebol-noite.webp" alt="Jogo de futebol à noite" className="col-span-4 row-span-4" priority />
        <PhotoTile src="/landing/foto-natacao.webp" alt="Atleta nadando" className="col-span-2 row-span-3" />
        <PhotoTile src="/landing/foto-corrida.webp" alt="Corredores ao pôr do sol" className="col-span-2 row-span-3" />
        <PhotoTile src="/landing/foto-musculacao.webp" alt="Levantamento de peso" className="col-span-2 row-span-2" />
        <PhotoTile src="/landing/foto-yoga.webp" alt="Prática de yoga" className="col-span-2 row-span-2" />
      </div>

      {/* Card da prontidão */}
      <div className="landing-float absolute -bottom-6 -left-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-card/90 p-3 pr-5 shadow-2xl shadow-black/50 backdrop-blur-xl sm:-left-8">
        <ScoreRing score={86} size={64} stroke={7} numberClassName="text-lg" />
        <div>
          <div className="text-[10px] font-semibold tracking-[0.18em] text-primary uppercase">Prontidão de hoje</div>
          <div className="font-heading text-base leading-tight font-bold">Pronto para<br />treinar pesado</div>
        </div>
      </div>

      {/* Treino vindo do relógio */}
      <div
        className="landing-float absolute -top-5 right-2 w-56 rounded-2xl border border-white/10 bg-card/90 p-3 shadow-2xl shadow-black/50 backdrop-blur-xl sm:-right-6"
        style={{ animationDelay: "-2.5s" }}
      >
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="grid size-6 place-items-center rounded-full bg-primary/15 text-primary">
            <WatchIcon className="size-3.5" />
          </span>
          Do Apple Watch · agora
        </div>
        <div className="mt-2 font-heading font-bold">Futebol · 72 min</div>
        <div className="mt-2 grid grid-cols-3 gap-2 text-center">
          <Mini label="km" value="8,4" />
          <Mini label="sprints" value="7" />
          <Mini label="bpm" value="158" />
        </div>
      </div>

      {/* Água */}
      <div
        className="landing-float absolute right-4 -bottom-8 hidden items-center gap-2 rounded-2xl border border-white/10 bg-card/90 px-3 py-2 shadow-2xl shadow-black/50 backdrop-blur-xl sm:flex"
        style={{ animationDelay: "-4s" }}
      >
        <DropletsIcon className="size-4 text-water" />
        <span className="text-sm"><strong className="tabular-nums">2,8</strong> / 3,3 L</span>
      </div>
    </Reveal>
  )
}

function PhotoTile({ src, alt, className, priority }: { src: string; alt: string; className?: string; priority?: boolean }) {
  return (
    <div className={cn("group relative overflow-hidden rounded-2xl border border-white/10", className)}>
      <Image
        src={src}
        alt={alt}
        fill
        priority={priority}
        sizes="(min-width: 1024px) 30vw, 60vw"
        className="object-cover transition-transform duration-700 group-hover:scale-110"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
    </div>
  )
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted/70 py-1">
      <div className="font-heading text-sm font-bold tabular-nums">{value}</div>
      <div className="text-[10px] text-muted-foreground">{label}</div>
    </div>
  )
}

function Marquee() {
  const items = [...MARQUEE, ...MARQUEE]
  return (
    <div className="relative border-y bg-card/40 py-4" aria-hidden="true">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-background to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-background to-transparent" />
      <div className="overflow-hidden">
        <div className="landing-marquee flex w-max gap-10">
          {items.map((it, i) => {
            const Icon = it.icon
            return (
              <span key={i} className="flex items-center gap-2.5 font-heading text-xl font-semibold text-muted-foreground">
                <Icon className="size-5 text-primary" />
                {it.label}
              </span>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/* ------------------------------ Seções comuns ------------------------------ */

function SectionHead({ kicker, title, text, center }: { kicker: string; title: React.ReactNode; text?: string; center?: boolean }) {
  return (
    <Reveal className={cn("max-w-3xl", center && "mx-auto text-center")}>
      <div className="text-xs font-semibold tracking-[0.22em] text-primary uppercase">{kicker}</div>
      <h2 className="mt-3 text-4xl leading-tight font-bold sm:text-5xl">{title}</h2>
      {text && <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{text}</p>}
    </Reveal>
  )
}

function Section({ id, children, className }: { id?: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={cn("scroll-mt-24 py-20 sm:py-28", className)}>
      <div className="mx-auto max-w-6xl px-4 md:px-8">{children}</div>
    </section>
  )
}

/* ------------------------------ Como funciona ------------------------------ */

const STEPS = [
  {
    icon: ActivityIcon,
    title: "Você treina",
    text: "Futebol, corrida, natação, pedal, academia ou yoga. Do jeito que você já faz.",
  },
  {
    icon: WatchIcon,
    title: "O relógio grava",
    text: "Frequência cardíaca, distância, calorias e, à noite, o sono e a VFC.",
  },
  {
    icon: SmartphoneIcon,
    title: "O iPhone envia sozinho",
    text: "O app Prime Atleta lê o Apple Health e manda tudo. Sem exportar arquivo, sem digitar número.",
  },
  {
    icon: GaugeIcon,
    title: "O Prime Atleta entende",
    text: "Calcula a carga, dá a nota de prontidão e diz se hoje é dia de forte, de leve ou de descanso.",
  },
]

function HowItWorks() {
  return (
    <Section id="como-funciona">
      <SectionHead
        kicker="Como funciona"
        title={<>Zero digitação. <span className="text-primary">Registro direto do smartwatch.</span></>}
        text="O seu relógio já sabe como foi o treino e como o seu corpo respondeu. O Prime Atleta junta tudo num lugar só e transforma em decisão."
      />
      <div className="relative mt-14 grid gap-4 md:grid-cols-4">
        <div className="landing-flow pointer-events-none absolute top-10 right-[12%] left-[12%] hidden h-px md:block" />
        {STEPS.map((s, i) => {
          const Icon = s.icon
          return (
            <Reveal key={s.title} delay={i * 120}>
              <div className="group relative h-full rounded-3xl border bg-card/60 p-6 transition-colors hover:border-primary/40">
                <div className="relative grid size-20 place-items-center rounded-2xl border border-primary/30 bg-background">
                  <span className="landing-ping absolute inset-0 rounded-2xl border border-primary/50" style={{ animationDelay: `${i * 0.6}s` }} />
                  <Icon className="size-8 text-primary" />
                </div>
                <div className="mt-5 text-xs font-semibold text-muted-foreground tabular-nums">0{i + 1}</div>
                <h3 className="mt-1 font-heading text-xl font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </div>
            </Reveal>
          )
        })}
      </div>
      <Reveal delay={200}>
        <p className="mt-6 text-sm text-muted-foreground">
          Usa Strava? Cada treino registrado no app é ligado à atividade do relógio, e as cargas vão para a descrição
          dela, como <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">Agachamento 4x5 100kg</code>.
        </p>
      </Reveal>
    </Section>
  )
}

/* -------------------------------- Esportes -------------------------------- */

function Sports() {
  return (
    <Section id="esportes" className="bg-gradient-to-b from-transparent via-card/30 to-transparent">
      <SectionHead
        kicker="Multiesportista"
        title={<>Um app para <span className="text-primary">todos</span> os seus esportes.</>}
        text="A maioria dos apps é feita para um esporte só. Quem joga bola na terça, corre no sábado e não larga a academia precisa de alguém que olhe a semana inteira, porque todos disputam a mesma recuperação."
      />
      <div className="mt-12">
        <SportExplorer />
      </div>
    </Section>
  )
}

/* -------------------------------- Prontidão -------------------------------- */

function Readiness() {
  return (
    <Section id="prontidao">
      <div className="grid items-end gap-6 lg:grid-cols-2">
        <SectionHead
          kicker="A sua pontuação"
          title={<>Uma nota de <span className="text-primary">0 a 100</span> que diz como você acordou.</>}
        />
        <Reveal delay={100}>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Todo dia, a Prontidão junta a VFC da noite, a FC de repouso, o sono e o seu check-in. Ela compara você
            com você mesmo e entrega um veredito claro: treinar forte, treinar leve ou descansar.{" "}
            <span className="text-foreground">Mexa nos controles e veja a nota mudar.</span>
          </p>
        </Reveal>
      </div>
      <Reveal delay={150} className="mt-12">
        <ReadinessSim />
      </Reveal>
    </Section>
  )
}

/* --------------------------------- Semana --------------------------------- */

function Week() {
  return (
    <Section id="semana" className="relative">
      <div className="pointer-events-none absolute top-1/2 right-0 -z-10 h-96 w-96 rounded-full bg-football/15 blur-[120px]" />
      <SectionHead
        kicker="O futebol manda na semana"
        title={<>A semana se organiza <span className="text-football">em volta do jogo</span>.</>}
        text="Perna pesada na véspera estraga o jogo. Jogo demais atrapalha a academia. O Prime Atleta segue regras simples para encaixar tudo: nada de perna pesada nas 48 h antes do jogo e, no dia seguinte, só superiores ou recuperação ativa."
      />
      <Reveal delay={120} className="mt-12">
        <WeekPlanner />
      </Reveal>
    </Section>
  )
}

/* ------------------------------- O produto ------------------------------- */

function Product() {
  return (
    <Section id="app" className="bg-gradient-to-b from-transparent via-card/30 to-transparent">
      <SectionHead
        center
        kicker="Por dentro do app"
        title="Feito para ler em 5 segundos, antes do treino."
        text="Web no computador e no celular, mais um app de iPhone que mostra o resumo do dia e registra água até sem internet."
      />
      <Reveal delay={100} className="mt-12">
        <Showcase />
      </Reveal>

      <div className="mt-20 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: DropletsIcon, title: "Água pelo clima", text: "A meta de água sobe com o calor da sua cidade, o treino e o jogo do dia." },
          { icon: MoonIcon, title: "Sono e dívida", text: "Horas, fases e o saldo de sono da semana, direto do relógio." },
          { icon: GaugeIcon, title: "Carga aguda:crônica", text: "Avisa quando a carga sobe rápido demais e o risco de lesão aumenta." },
          { icon: FlowerIcon, title: "Recuperação ativa", text: "Meta semanal de yoga e mobilidade que cresce com os jogos." },
        ].map((f, i) => {
          const Icon = f.icon
          return (
            <Reveal key={f.title} delay={i * 90}>
              <div className="h-full rounded-3xl border bg-card/60 p-6 transition-transform hover:-translate-y-1">
                <Icon className="size-6 text-primary" />
                <h3 className="mt-4 font-heading text-lg font-bold">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.text}</p>
              </div>
            </Reveal>
          )
        })}
      </div>
    </Section>
  )
}

/* ------------------------------ Compartilhar ------------------------------ */

function Share() {
  return (
    <Section id="compartilhar">
      <div className="grid items-center gap-12 lg:grid-cols-2">
        <div>
          <SectionHead
            kicker="Compartilhe"
            title={<>Seu treino virou <span className="text-primary">story</span>.</>}
            text="Adesivos prontos para o Instagram com a prontidão, o sono, a água e o resumo do treino. Em cima da sua foto ou com fundo transparente."
          />
          <Reveal delay={150}>
            <Link href="/cadastro" className={cn(btnPrimary, "mt-8")}>
              Quero os meus adesivos <ArrowRightIcon className="size-4" />
            </Link>
          </Reveal>
        </div>

        <Reveal delay={100} className="relative mx-auto w-full max-w-md">
          <div className="relative aspect-[9/16] w-64 overflow-hidden rounded-[2.2rem] border-[6px] border-zinc-800 shadow-2xl shadow-black/60 sm:w-72 mx-auto">
            <Image src="/landing/foto-yoga-por-do-sol.webp" alt="Atleta ao pôr do sol" fill sizes="18rem" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/50" />
            <div className="absolute inset-x-4 bottom-8 flex items-center gap-3 rounded-2xl bg-black/55 p-3 backdrop-blur-md">
              <ScoreRing score={86} size={56} stroke={6} numberClassName="text-base" />
              <div>
                <div className="text-[9px] font-semibold tracking-[0.18em] text-primary uppercase">Prontidão de hoje</div>
                <div className="font-heading text-sm leading-tight font-bold">Pronto para treinar pesado</div>
                <div className="mt-0.5 text-[10px] text-white/70">PRIME ATLETA</div>
              </div>
            </div>
          </div>
          <div className="landing-float absolute top-6 -left-2 -rotate-6 sm:-left-12">
            <SleepSticker />
          </div>
          <div className="landing-float absolute -right-2 bottom-40 rotate-3 sm:-right-12 sm:bottom-28" style={{ animationDelay: "-3s" }}>
            <WorkoutSticker />
          </div>
        </Reveal>
      </div>
    </Section>
  )
}

function SleepSticker() {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-zinc-900/90 p-3 pr-4 shadow-2xl shadow-black/60 backdrop-blur-md">
      <div className="relative">
        <ScoreRing score={92} size={52} stroke={6} hideNumber label="Eficiência do sono 92%" />
        <MoonIcon className="absolute inset-0 m-auto size-5 text-primary" />
      </div>
      <div>
        <div className="text-[9px] font-semibold tracking-[0.18em] text-primary uppercase">Última noite</div>
        <div className="font-heading text-2xl leading-none font-bold">
          7<span className="text-sm">h</span>40
        </div>
        <div className="mt-1 flex h-1.5 w-28 overflow-hidden rounded-full">
          <span className="w-[18%] bg-sleep-deep" />
          <span className="w-[52%] bg-sleep-light" />
          <span className="w-[30%] bg-sleep-rem" />
        </div>
        <div className="mt-1 text-[9px] text-white/60">92% eficiência · PRIME ATLETA</div>
      </div>
    </div>
  )
}

function WorkoutSticker() {
  return (
    <div className="w-56 rounded-2xl border border-white/10 bg-zinc-900/90 p-3 shadow-2xl shadow-black/60 backdrop-blur-md">
      <div className="flex items-center justify-between">
        <span className="rounded-md bg-primary px-1.5 py-0.5 text-[9px] font-bold text-primary-foreground uppercase">Treino A</span>
        <span className="text-[9px] text-white/60">PRIME ATLETA</span>
      </div>
      <div className="mt-2 text-[9px] tracking-[0.16em] text-white/60 uppercase">Volume total</div>
      <div className="font-heading text-2xl leading-none font-bold">
        8.450 <span className="text-sm">kg</span>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
        <Mini label="min" value="58" />
        <Mini label="RPE" value="8" />
        <Mini label="bpm" value="132" />
      </div>
    </div>
  )
}

/* -------------------------------- Ciência -------------------------------- */

function Science() {
  const items = [
    {
      icon: ShieldCheckIcon,
      title: "Medido é medido. Estimado é estimado.",
      text: "Cada número diz de onde veio: do relógio, do Strava ou de um cálculo. Nada de inventar dado para parecer bonito.",
    },
    {
      icon: FlaskConicalIcon,
      title: "Ciência do esporte, não achismo",
      text: "VFC (Plews, Buchheit), carga aguda:crônica (Gabbett), monotonia e strain (Foster). Cada regra tem a referência explicada.",
    },
    {
      icon: HeartPulseIcon,
      title: "Você comparado com você",
      text: "O normal de cada atleta é diferente. A nota usa a sua média dos últimos 60 dias, não uma tabela genérica.",
    },
  ]
  return (
    <Section id="ciencia" className="relative">
      <div className="relative overflow-hidden rounded-[2rem] border">
        <Image src="/landing/foto-academia.webp" alt="" fill sizes="100vw" className="object-cover opacity-25" />
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/90 to-background/60" />
        <div className="relative p-6 sm:p-12">
          <SectionHead kicker="Os princípios" title="Dados reais. Decisões honestas." />
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {items.map((it, i) => {
              const Icon = it.icon
              return (
                <Reveal key={it.title} delay={i * 100}>
                  <div className="h-full rounded-3xl border bg-background/70 p-6 backdrop-blur">
                    <Icon className="size-6 text-primary" />
                    <h3 className="mt-4 font-heading text-lg font-bold">{it.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{it.text}</p>
                  </div>
                </Reveal>
              )
            })}
          </div>
          <p className="mt-6 text-xs text-muted-foreground">
            O Prime Atleta é apoio à decisão, não diagnóstico. Sentiu dor ou sinal de lesão, procure um médico ou
            fisioterapeuta.
          </p>
        </div>
      </div>
    </Section>
  )
}

/* -------------------------------- Perguntas -------------------------------- */

const FAQ = [
  {
    q: "Preciso digitar meus treinos?",
    a: "Não. Os treinos gravados no Apple Watch chegam sozinhos pelo app Prime Atleta do iPhone (que lê o Apple Health) ou pelo Strava. Na musculação, você marca as séries e as cargas no app durante o treino, e o relógio completa com a FC e as calorias.",
  },
  {
    q: "Funciona com qual relógio?",
    a: "Hoje o caminho mais completo é o Apple Watch, porque ele traz também o sono e a VFC pelo Apple Health. Treinos de outros relógios que sincronizam com o Strava também aparecem.",
  },
  {
    q: "Como a nota de prontidão é calculada?",
    a: "Ela pesa VFC da noite (30%), sono (25%), FC de repouso (20%), energia (15%) e dor (15%), sempre contra o seu próprio normal. A carga da semana pode baixar o veredito, e o pior motivo sempre vale.",
  },
  {
    q: "Serve para quem não joga futebol?",
    a: "Serve. O futebol tem recursos próprios, como o veredito do dia de jogo, mas a prontidão, a carga, o sono, a água e a recuperação ativa valem para qualquer combinação de esportes.",
  },
  {
    q: "E os meus dados do Strava?",
    a: "O Prime Atleta segue a política do Strava: os números das atividades ficam em cache por no máximo 7 dias. O que fica guardado para sempre é o que você mesmo registra.",
  },
]

function Faq() {
  return (
    <Section id="perguntas">
      <SectionHead center kicker="Perguntas" title="Ficou alguma dúvida?" />
      <div className="mx-auto mt-10 flex max-w-3xl flex-col gap-3">
        {FAQ.map((f, i) => (
          <Reveal key={f.q} delay={i * 60}>
            <details className="group rounded-2xl border bg-card/60 open:border-primary/40">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 font-heading font-semibold [&::-webkit-details-marker]:hidden">
                {f.q}
                <ChevronDownIcon className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
              </summary>
              <p className="px-5 pb-5 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
            </details>
          </Reveal>
        ))}
      </div>
    </Section>
  )
}

/* -------------------------------- Fechamento -------------------------------- */

function FinalCta() {
  return (
    <section className="px-4 pb-20 md:px-8">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] border">
        <Image src="/landing/foto-futebol.webp" alt="Bola de futebol no gramado" fill sizes="100vw" className="object-cover object-right" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/90 to-background/40 md:bg-gradient-to-r md:via-background/85 md:to-background/30" />
        <div className="relative max-w-xl p-8 pt-40 sm:p-14 md:pt-14">
          <h2 className="text-4xl leading-tight font-bold sm:text-5xl">
            Pare de adivinhar. <span className="text-primary">Treine pelo que o seu corpo diz.</span>
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Conecte o relógio, faça o primeiro check-in e receba a sua primeira nota de prontidão.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/cadastro" className={btnPrimary}>
              Criar minha conta <ArrowRightIcon className="size-4" />
            </Link>
            <Link href="/entrar" className={btnGhost}>
              Já tenho conta
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="border-t py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 text-sm text-muted-foreground md:flex-row md:items-center md:px-8">
        <Brand className="text-base" />
        <p>Performance para quem pratica mais de um esporte.</p>
        <p className="text-xs">
          Fotos:{" "}
          <a href="https://unsplash.com" className="underline-offset-2 hover:underline" target="_blank" rel="noreferrer">
            Unsplash
          </a>
        </p>
      </div>
    </footer>
  )
}
