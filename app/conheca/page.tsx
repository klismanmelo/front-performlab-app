import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import {
  ActivityIcon,
  ArrowRightIcon,
  BikeIcon,
  ChevronDownIcon,
  DropletIcon,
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
  WatchIcon,
  WavesIcon,
} from "lucide-react"

import { Brand } from "@/components/app/brand"
import { Reveal } from "@/components/landing/reveal"
import { ReadinessSim } from "@/components/landing/readiness-sim"
import { PhoneFrame } from "@/components/landing/phone-frame"
import { RotatingWord } from "@/components/landing/rotating-word"
import { ScoreRing } from "@/components/landing/score-ring"
import { Showcase } from "@/components/landing/showcase"
import { SportExplorer } from "@/components/landing/sport-explorer"
import { WeekPlanner } from "@/components/landing/week-planner"
import { ButtonLink } from "@/components/ui/button-link"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: { absolute: "Prime Atleta · Performance para quem pratica mais de um esporte" },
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
  { icon: DropletIcon, label: "Água" },
  { icon: GaugeIcon, label: "Prontidão" },
]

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

const NAV = [
  { href: "#como-funciona", label: "Como funciona" },
  { href: "#esportes", label: "Esportes" },
  { href: "#prontidao", label: "Prontidão" },
  { href: "#app", label: "O app" },
  { href: "#perguntas", label: "Perguntas" },
]

function Header() {
  return (
    <header className="fixed inset-x-0 top-0 z-(--z-header) border-b bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <div className="mx-auto flex h-(--header-height) max-w-6xl items-center justify-between gap-3 px-4 md:px-8">
        <Link href="/conheca" aria-label="Prime Atleta" className="flex h-10 shrink-0 items-center">
          <Brand className="text-base" />
        </Link>
        <nav aria-label="Seções" className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className="relative touch-target transition-colors hover:text-foreground">
              {n.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-1">
          <ButtonLink href="/entrar" variant="ghost" size="sm">
            Entrar
          </ButtonLink>
          <ButtonLink href="/cadastro" size="sm">
            Criar conta
          </ButtonLink>
        </div>
      </div>
    </header>
  )
}

function Hero() {
  return (
    <section className="relative isolate pt-28 pb-16 sm:pt-32 lg:pb-24">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 md:px-8 lg:grid-cols-[1.05fr_1fr]">
        <div>
          <Reveal>
            <h1 className="text-5xl leading-[1.02] font-bold sm:text-6xl lg:text-7xl">
              Para quem ama
              <br />
              <RotatingWord words={SPORT_WORDS} />
              <br />
              e mais um esporte.
            </h1>
          </Reveal>
          <Reveal delay={100}>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
              O Prime Atleta puxa os treinos direto do smartwatch, dá uma nota de prontidão de{" "}
              <strong className="text-foreground">0 a 100</strong> todo dia e organiza a semana em torno de todos os
              esportes que você pratica. Você treina. O relógio grava. O app entende.
            </p>
          </Reveal>
          <Reveal delay={200}>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/cadastro" size="lg">
                Começar agora <ArrowRightIcon data-icon="inline-end" />
              </ButtonLink>
              <ButtonLink href="#prontidao" size="lg" variant="outline">
                Testar a nota de prontidão
              </ButtonLink>
            </div>
          </Reveal>
          <Reveal delay={300}>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5"><WatchIcon className="size-4" /> Apple Watch</span>
              <span className="flex items-center gap-1.5"><HeartPulseIcon className="size-4" /> Apple Health</span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-strava" /> Strava
              </span>
            </div>
          </Reveal>
        </div>

        <HeroStage />
      </div>
    </section>
  )
}

/**
 * Quatro esportes em faixas no ângulo do símbolo (24°) e o app na frente. Cada
 * faixa tem 26% da largura mais 41,8% do corte: 24° na proporção 16:15 do palco.
 */
const STRIPS = [
  { src: "/landing/foto-futebol-noite.webp", alt: "Jogo de futebol à noite", left: "-20.4%", position: "42% 50%" },
  { src: "/landing/foto-corrida.webp", alt: "Corredores ao pôr do sol", left: "7.2%", position: "50% 50%" },
  { src: "/landing/foto-musculacao.webp", alt: "Levantamento de peso", left: "34.8%", position: "50% 50%" },
  { src: "/landing/foto-natacao.webp", alt: "Atleta nadando", left: "62.4%", position: "50% 50%" },
]

function HeroStage() {
  return (
    <Reveal delay={150} className="relative mx-auto w-full max-w-lg lg:max-w-none">
      <div className="relative aspect-[16/15] overflow-hidden rounded-xl">
        {STRIPS.map((s, i) => (
          <div
            key={s.src}
            className="absolute inset-y-0 w-[67.8%] [clip-path:polygon(61.65%_0,100%_0,38.35%_100%,0_100%)]"
            style={{ left: s.left }}
          >
            <Image
              src={s.src}
              alt={s.alt}
              fill
              preload={i === 0}
              sizes="(min-width: 1024px) 24rem, 70vw"
              className="object-cover"
              style={{ objectPosition: s.position }}
            />
          </div>
        ))}
        <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-background/10 to-transparent" />
      </div>
      <PhoneFrame
        shot={{
          src: "/landing/tela-painel-celular.webp",
          w: 780,
          h: 1688,
          alt: "Painel no celular: prontidão 90, treinar forte",
        }}
        className="absolute -bottom-8 left-1/2 w-[42%] -translate-x-1/2"
      />
    </Reveal>
  )
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-muted py-1">
      <div className="metric text-sm">{value}</div>
      <div className="text-2xs text-muted-foreground">{label}</div>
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
                <Icon className="size-5" />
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
      <div className="eyebrow text-muted-foreground">{kicker}</div>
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
        title={<>Zero digitação. Registro direto do smartwatch.</>}
        text="O seu relógio já sabe como foi o treino e como o seu corpo respondeu. O Prime Atleta junta tudo num lugar só e transforma em decisão."
      />
      <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s, i) => {
          const Icon = s.icon
          return (
            <Reveal key={s.title} delay={i * 120}>
              <div className="h-full rounded-xl border bg-card p-6">
                <div className="flex items-start justify-between">
                  <Icon className="size-8" strokeWidth={1.5} />
                  <span className="metric text-2xl text-muted-foreground">{i + 1}</span>
                </div>
                <h3 className="mt-8 font-heading text-xl font-bold">{s.title}</h3>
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
    <Section id="esportes" className="border-y bg-card/40">
      <SectionHead
        kicker="Multiesportista"
        title={<>Um app para todos os seus esportes.</>}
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
    <Section id="semana">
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
    <Section id="app" className="border-y bg-card/40">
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
          { icon: DropletIcon, color: "text-water", title: "Água pelo clima", text: "A meta de água sobe com o calor da sua cidade, o treino e o jogo do dia." },
          { icon: MoonIcon, color: "text-sleep-rem", title: "Sono e dívida", text: "Horas, fases e o saldo de sono da semana, direto do relógio." },
          { icon: GaugeIcon, color: "text-foreground", title: "Carga × seu normal", text: "Avisa quando a carga sobe rápido demais e o risco de lesão aumenta." },
          { icon: FlowerIcon, color: "text-recovery", title: "Recuperação ativa", text: "Meta semanal de yoga e mobilidade que cresce com os jogos." },
        ].map((f, i) => {
          const Icon = f.icon
          return (
            <Reveal key={f.title} delay={i * 90}>
              <div className="h-full rounded-xl border bg-card p-6">
                <Icon className={cn("size-6", f.color)} />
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
            title={<>Seu treino virou story.</>}
            text="Adesivos prontos para o Instagram com a prontidão, o sono, a água e o resumo do treino. Em cima da sua foto ou com fundo transparente."
          />
          <Reveal delay={150}>
            <ButtonLink href="/cadastro" size="lg" className="mt-8">
              Quero os meus adesivos <ArrowRightIcon data-icon="inline-end" />
            </ButtonLink>
          </Reveal>
        </div>

        <Reveal delay={100} className="relative mx-auto w-full max-w-md">
          <div className="relative aspect-[9/16] mx-auto w-64 overflow-hidden rounded-3xl border-[6px] border-secondary shadow-2xl sm:w-72">
            <Image src="/landing/foto-yoga-por-do-sol.webp" alt="Atleta ao pôr do sol" fill sizes="18rem" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/50" />
            <div className="absolute inset-x-4 bottom-8 flex items-center gap-3 rounded-xl bg-background/85 p-3">
              <ScoreRing score={86} size={56} stroke={6} numberClassName="text-base" />
              <div>
                <div className="eyebrow text-2xs text-primary">Prontidão de hoje</div>
                <div className="font-heading text-sm leading-tight font-bold">Pronto para treinar pesado</div>
                <div className="mt-0.5 text-2xs text-muted-foreground">PRIME ATLETA</div>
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
    <div className="flex items-center gap-3 rounded-xl border bg-card p-3 pr-4 shadow-2xl">
      <div className="relative">
        <ScoreRing score={95} size={52} stroke={6} color="var(--sleep-rem)" hideNumber label="Eficiência do sono 95%" />
        <MoonIcon className="absolute inset-0 m-auto size-5 text-sleep-rem" />
      </div>
      <div>
        <div className="eyebrow text-2xs text-sleep-rem">Última noite</div>
        <div className="font-heading text-2xl leading-none font-bold">
          7<span className="text-sm">h</span>42
        </div>
        <div className="mt-1 flex h-1.5 w-28 overflow-hidden rounded-full">
          <span className="w-[18%] bg-sleep-deep" />
          <span className="w-[52%] bg-sleep-light" />
          <span className="w-[30%] bg-sleep-rem" />
        </div>
        <div className="mt-1 text-2xs text-muted-foreground">95% eficiência · PRIME ATLETA</div>
      </div>
    </div>
  )
}

function WorkoutSticker() {
  return (
    <div className="w-56 rounded-xl border bg-card p-3 shadow-2xl">
      <div className="flex items-center justify-between">
        <span className="rounded-md bg-primary px-1.5 py-0.5 text-2xs font-bold text-primary-foreground uppercase">Treino A</span>
        <span className="text-2xs text-muted-foreground">PRIME ATLETA</span>
      </div>
      <div className="mt-2 eyebrow text-2xs text-muted-foreground">Volume total</div>
      <div className="font-heading text-2xl leading-none font-bold">
        4.520 <span className="text-sm">kg</span>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
        <Mini label="min" value="58" />
        <Mini label="RPE" value="7" />
        <Mini label="bpm" value="124" />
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
      <div className="relative overflow-hidden rounded-xl border">
        <Image src="/landing/foto-academia.webp" alt="" fill sizes="100vw" className="object-cover opacity-25" />
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/90 to-background/60" />
        <div className="relative p-6 sm:p-12">
          <SectionHead kicker="Os princípios" title="Dados reais. Decisões honestas." />
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {items.map((it, i) => {
              const Icon = it.icon
              return (
                <Reveal key={it.title} delay={i * 100}>
                  <div className="h-full rounded-xl border bg-background/85 p-6">
                    <Icon className="size-6" />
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
    a: "Ela pesa VFC da noite (29%), sono (24%), FC de repouso (19%), energia (14%) e dor (14%), sempre contra o seu próprio normal. A carga da semana pode baixar o veredito, e o pior motivo sempre vale.",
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
            <details className="group rounded-xl border bg-card">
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
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-xl border">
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
            <ButtonLink href="/cadastro" size="lg">
              Criar minha conta <ArrowRightIcon data-icon="inline-end" />
            </ButtonLink>
            <ButtonLink href="/entrar" size="lg" variant="outline">
              Já tenho conta
            </ButtonLink>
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
          <a href="https://unsplash.com" className="relative touch-target underline-offset-2 hover:underline" target="_blank" rel="noreferrer">
            Unsplash
          </a>
        </p>
      </div>
    </footer>
  )
}
