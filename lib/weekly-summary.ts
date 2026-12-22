/*
 * Resumo semanal: regras puras (sem banco) que leem os números da semana e
 * decidem a nota, os ganhos, as perdas, os aprendizados, a palavra do
 * treinador e as missões da próxima semana.
 *
 * Princípios:
 * - Compara o atleta com ele mesmo (semana anterior, média e plano dele).
 * - Só fala do que tem dado. Pilar sem dado não entra na nota e é dito na tela.
 * - Perda vira ação: cada missão nasce de uma perda da semana.
 *
 * Os limites de carga e sono são os mesmos da Prontidão (lib/readiness.ts).
 * lib/services/weekly-summary.ts junta os dados do banco.
 */
import { formatMinutes } from "./active-recovery"
import { formatNumber, formatSleep } from "./format"
import { ACWR_ALERT, clamp01, MONOTONY_ALERT } from "./readiness"

/* --------------------------------- Fatos ---------------------------------- */

export type WeekDayFacts = {
  key: string
  /** "Seg" */
  day: string
  /** Carga (min × RPE) por tipo. */
  gym: number
  football: number
  other: number
  title: string
  done: boolean
  missed: boolean
  sleepMin: number | null
  readiness: number | null
}

export type LiftFact = { name: string; loadKg: number; reps: number; e1rm: number; before: number }

/** Dois grupos de dias comparados (ex.: noites boas × curtas), com quantos dias em cada. */
export type Contrast = { a: number; b: number; nA: number; nB: number }

export type WeekFacts = {
  start: string
  end: string
  firstName: string
  days: WeekDayFacts[]
  load: {
    total: number
    prev: number
    acwr: number | null
    calibrating: boolean
    /** Média semanal dos 28 dias até domingo: base da faixa da próxima semana. */
    chronic: number
    monotony: number | null
    /** Carga das últimas 8 semanas; a última é esta. */
    weeks: { start: string; total: number }[]
  }
  training: {
    /** Treinos feitos (sessões do app + só do Watch, sem recuperação ativa). */
    sessions: number
    trainingDays: number
    /** Dias que tinham treino planejado e passaram sem treino. */
    missed: number
    /** O atleta tinha plano nesta semana. */
    hasPlan: boolean
    minutes: number
    prevMinutes: number
    games: number
    gameMinutes: number
    volumeKg: number
    prevVolumeKg: number
    distanceKm: number
    kcal: number
    maxHr: number | null
    /** Semanas seguidas (esta incluída) com 3 ou mais dias de treino. */
    streakWeeks: number
  }
  /** Marcas que passaram o melhor de antes. */
  prs: LiftFact[]
  /** Principais exercícios da semana contra o melhor das 4 semanas anteriores. */
  lifts: LiftFact[]
  sleep: { nights: number; avg: number | null; prevAvg: number | null; target: number; shortNights: number }
  body: {
    hrv: number | null
    hrvPrev: number | null
    hrvStatus: "low" | "normal" | "high" | null
    rhr: number | null
    rhrPrev: number | null
  }
  water: { logged: number; reached: number; avgMl: number | null }
  recovery: { done: number; goal: number }
  checkIns: number
  weight: { now: number; before: number | null } | null
  patterns: {
    /** VFC depois de noites na meta (a) × noites curtas (b), 8 semanas. */
    sleepHrv: Contrast | null
    /** FC de repouso no dia seguinte ao futebol (a) × outros dias (b). */
    gameRhr: Contrast | null
    /** Sono na noite do futebol (a) × outras noites (b), em minutos. */
    gameSleep: Contrast | null
  }
}

/* -------------------------------- Relatório ------------------------------- */

export type IconKey =
  | "trophy" | "check" | "dumbbell" | "gauge" | "moon" | "heart" | "drop" | "flower" | "goal" | "flame" | "clipboard" | "calendar" | "repeat"

export type Insight = { key: string; icon: IconKey; title: string; detail: string; figure?: string }
export type Pillar = { key: "training" | "load" | "recovery" | "habits"; label: string; score: number | null; note: string }

export type WeekReport = {
  /** Nota da semana, 0 a 100 (null com menos de 2 pilares medidos). */
  score: number | null
  verdict: string
  /** Manchete da semana, em duas linhas. */
  headline: [string, string]
  pillars: Pillar[]
  wins: Insight[]
  losses: Insight[]
  learnings: Insight[]
  coach: string[]
  missions: Insight[]
}

const PILLAR_WEIGHTS = { training: 0.3, load: 0.25, recovery: 0.25, habits: 0.2 } as const

const SHORT_WEEK_DAYS = 2
/** Dias de treino que valem uma semana cheia quando não há plano. */
const FULL_WEEK_DAYS = 4
const MIN_NIGHTS = 3

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const pct = (now: number, before: number) => Math.round(((now - before) / before) * 100)
const dec = (n: number) => n.toFixed(2).replace(".", ",")
const kg = (n: number) => `${formatNumber(n)} kg`

export function weekPillars(f: WeekFacts): Pillar[] {
  const t = f.training
  const planned = t.trainingDays + t.missed
  const training = t.hasPlan && planned ? t.trainingDays / planned : clamp01(t.trainingDays / FULL_WEEK_DAYS)
  const trainingNote = t.hasPlan && planned
    ? `${t.trainingDays} de ${plural(planned, "dia", "dias")} do plano`
    : `${plural(t.trainingDays, "dia", "dias")} de treino`

  const { acwr, calibrating, monotony } = f.load
  let load: number | null = null
  let loadNote = "Calibrando: precisa de cerca de 4 semanas de treinos"
  if (acwr !== null && !calibrating) {
    load = acwr > ACWR_ALERT ? 0.35 : acwr > 1.3 ? 0.7 : acwr >= 0.8 ? 1 : acwr >= 0.5 ? 0.7 : 0.4
    if (monotony !== null && monotony > MONOTONY_ALERT) load -= 0.15
    loadNote =
      acwr > 1.3
        ? `${dec(acwr)}× o seu normal: subiu rápido`
        : acwr >= 0.8
          ? `${dec(acwr)}× o seu normal: na zona ideal`
          : `${dec(acwr)}× o seu normal: abaixo do ideal`
  }

  const body: number[] = []
  const bodyNote: string[] = []
  if (f.sleep.avg !== null && f.sleep.nights >= MIN_NIGHTS) {
    body.push(clamp01(0.9 + (f.sleep.avg / f.sleep.target - 1) * 2.5))
    bodyNote.push(`sono ${formatSleep(f.sleep.avg)} por noite`)
  }
  if (f.body.hrvStatus) {
    body.push({ low: 0.45, normal: 0.85, high: 1 }[f.body.hrvStatus])
    bodyNote.push(`VFC ${{ low: "abaixo", normal: "dentro", high: "acima" }[f.body.hrvStatus]} da faixa`)
  }

  const habits: number[] = []
  const habitsNote: string[] = []
  if (f.water.logged) {
    habits.push(f.water.reached / 7)
    habitsNote.push(`água em ${f.water.reached} de 7 dias`)
  }
  if (f.recovery.done > 0 || f.water.logged) {
    habits.push(clamp01(f.recovery.done / f.recovery.goal))
    habitsNote.push(`recuperação ativa ${formatMinutes(f.recovery.done)}`)
  }

  const mean = (v: number[]) => (v.length ? v.reduce((a, x) => a + x, 0) / v.length : null)
  const to100 = (v: number | null) => (v === null ? null : Math.round(clamp01(v) * 100))
  const text = (parts: string[], empty: string) => {
    const s = parts.join(" · ")
    return s ? s[0].toUpperCase() + s.slice(1) : empty
  }
  return [
    { key: "training", label: "Treino", score: to100(training), note: trainingNote },
    { key: "load", label: "Carga", score: to100(load), note: loadNote },
    { key: "recovery", label: "Recuperação", score: to100(mean(body)), note: text(bodyNote, "Sem noites suficientes medidas") },
    { key: "habits", label: "Hábitos", score: to100(mean(habits)), note: text(habitsNote, "Sem água nem recuperação ativa registradas") },
  ]
}

export function weekScore(pillars: Pillar[]) {
  const used = pillars.filter((p) => p.score !== null)
  if (used.length < 2) return null
  const weight = used.reduce((a, p) => a + PILLAR_WEIGHTS[p.key], 0)
  return Math.round(used.reduce((a, p) => a + p.score! * PILLAR_WEIGHTS[p.key], 0) / weight)
}

export function scoreVerdict(score: number | null) {
  if (score === null) return "Dados insuficientes para a nota"
  if (score >= 85) return "Semana Prime"
  if (score >= 70) return "Semana forte"
  if (score >= 55) return "Semana em construção"
  return "Semana de alerta"
}

/** Lista ordenada pelo peso: o que mais importa primeiro. */
type Ranked = Insight & { weight: number }
const top = (list: Ranked[], n: number): Insight[] =>
  [...list]
    .sort((a, b) => b.weight - a.weight)
    .slice(0, n)
    .map(({ key, icon, title, detail, figure }) => ({ key, icon, title, detail, figure }))

const overloaded = (f: WeekFacts) => f.load.acwr !== null && !f.load.calibrating && f.load.acwr > 1.3
const sleptShort = (f: WeekFacts) =>
  f.sleep.avg !== null && f.sleep.nights >= MIN_NIGHTS && (f.sleep.avg < f.sleep.target - 20 || f.sleep.shortNights >= 3)

function wins(f: WeekFacts): Insight[] {
  const out: Ranked[] = []
  const t = f.training
  f.prs.slice(0, 2).forEach((p, i) =>
    out.push({
      key: `pr-${i}`, icon: "trophy", weight: 100 - i,
      title: `Recorde: ${p.name}`,
      figure: `${kg(p.loadKg)} × ${p.reps}`,
      detail: `Força máxima estimada de ${formatNumber(p.before, 0)} para ${formatNumber(p.e1rm, 0)} kg.`,
    })
  )
  if (t.hasPlan && !t.missed && t.trainingDays >= 3) {
    out.push({ key: "plan", icon: "check", weight: 85, title: "Plano cumprido inteiro", figure: `${t.trainingDays}/${t.trainingDays}`, detail: "Nenhum dia planejado ficou sem treino. Constância é o que constrói atleta." })
  }
  if (t.games) {
    out.push({
      key: "games", icon: "goal", weight: 62,
      title: t.games === 1 ? "Jogo na conta" : `${t.games} jogos na mesma semana`,
      figure: t.gameMinutes ? `${t.gameMinutes} min` : undefined,
      detail: t.gameMinutes ? "Tempo em campo, a melhor preparação específica que existe." : "Futebol registrado nesta semana.",
    })
  }
  if (t.volumeKg && t.prevVolumeKg && pct(t.volumeKg, t.prevVolumeKg) >= 5 && !overloaded(f)) {
    out.push({ key: "volume", icon: "dumbbell", weight: 72, title: "Mais ferro movido", figure: `+${pct(t.volumeKg, t.prevVolumeKg)}%`, detail: `${formatNumber(t.volumeKg, 0)} kg na academia, contra ${formatNumber(t.prevVolumeKg, 0)} kg na semana anterior.` })
  }
  if (f.load.acwr !== null && !f.load.calibrating && f.load.acwr >= 0.8 && f.load.acwr <= 1.3) {
    out.push({ key: "load", icon: "gauge", weight: 66, title: "Carga na zona ideal", figure: `${dec(f.load.acwr)}×`, detail: "Você treinou o bastante para evoluir sem subir rápido demais em relação às últimas 4 semanas." })
  }
  if (f.sleep.avg !== null && f.sleep.nights >= MIN_NIGHTS && !sleptShort(f)) {
    const gain = f.sleep.prevAvg === null ? 0 : f.sleep.avg - f.sleep.prevAvg
    if (gain >= 15) out.push({ key: "sleep", icon: "moon", weight: 74, title: "Você dormiu mais", figure: `+${gain} min`, detail: `${formatSleep(f.sleep.avg)} por noite, contra ${formatSleep(f.sleep.prevAvg!)} na semana anterior.` })
    else if (f.sleep.avg >= f.sleep.target) out.push({ key: "sleep", icon: "moon", weight: 64, title: "Sono em dia", figure: formatSleep(f.sleep.avg), detail: `Média por noite dentro da sua meta de ${formatSleep(f.sleep.target)}.` })
  }
  if (f.body.hrvStatus === "high") {
    out.push({ key: "hrv", icon: "heart", weight: 70, title: "Corpo absorvendo bem", figure: f.body.hrv ? `${Math.round(f.body.hrv)} ms` : undefined, detail: "Sua VFC fechou a semana acima da sua faixa normal." })
  } else if (f.body.rhr !== null && f.body.rhrPrev !== null && f.body.rhrPrev - f.body.rhr >= 2) {
    out.push({ key: "rhr", icon: "heart", weight: 58, title: "Coração mais calmo", figure: `−${Math.round(f.body.rhrPrev - f.body.rhr)} bpm`, detail: `FC de repouso média de ${Math.round(f.body.rhr)} bpm, contra ${Math.round(f.body.rhrPrev)} na semana anterior.` })
  }
  if (f.water.reached >= 5) {
    out.push({ key: "water", icon: "drop", weight: 60, title: "Hidratação de atleta", figure: `${f.water.reached}/7`, detail: "Dias com a meta de água batida." })
  }
  if (f.recovery.done >= f.recovery.goal) {
    out.push({ key: "recovery", icon: "flower", weight: 57, title: "Recuperação ativa no alvo", figure: formatMinutes(f.recovery.done), detail: `A meta da semana era ${formatMinutes(f.recovery.goal)}.` })
  }
  if (t.streakWeeks >= 3) {
    out.push({ key: "streak", icon: "flame", weight: 68, title: "Sequência viva", figure: `${t.streakWeeks} semanas`, detail: "Seguidas treinando 3 dias ou mais." })
  }
  return top(out, 4)
}

function losses(f: WeekFacts): Insight[] {
  const out: Ranked[] = []
  const t = f.training
  const { acwr, calibrating, monotony } = f.load
  if (overloaded(f)) {
    out.push({
      key: "overload", icon: "gauge", weight: acwr! > ACWR_ALERT ? 100 : 80,
      title: "A carga subiu rápido demais", figure: `${dec(acwr!)}×`,
      detail: `O ideal fica entre 0,8 e 1,3 vez a sua média de 4 semanas. ${acwr! > ACWR_ALERT ? "Acima de 1,5 o risco de lesão cresce." : "Dá para sustentar por uma semana, não por duas."}`,
    })
  } else if (acwr !== null && !calibrating && acwr < 0.8) {
    out.push({ key: "underload", icon: "gauge", weight: 60, title: "Estímulo abaixo do seu normal", figure: `${dec(acwr)}×`, detail: "Se foi uma semana leve de propósito, ótimo. Se não foi, é hora de retomar." })
  }
  if (sleptShort(f)) {
    const gap = f.sleep.target - f.sleep.avg!
    out.push({
      key: "sleep", icon: "moon", weight: 90,
      title: "O sono ficou devendo", figure: gap > 0 ? `−${gap} min` : `${f.sleep.shortNights} noites`,
      detail: `Média de ${formatSleep(f.sleep.avg!)} por noite para uma meta de ${formatSleep(f.sleep.target)}${f.sleep.shortNights ? `, com ${plural(f.sleep.shortNights, "noite", "noites")} abaixo de 6h` : ""}.`,
    })
  }
  if (t.missed) {
    out.push({ key: "missed", icon: "calendar", weight: 70 + Math.min(t.missed, 4) * 4, title: t.missed === 1 ? "Um treino ficou pelo caminho" : `${t.missed} treinos ficaram pelo caminho`, figure: `${t.trainingDays}/${t.trainingDays + t.missed}`, detail: "Dias do plano que passaram sem nenhum treino." })
  }
  if (f.body.hrvStatus === "low") {
    out.push({ key: "hrv", icon: "heart", weight: 84, title: "O corpo pediu trégua", figure: f.body.hrv ? `${Math.round(f.body.hrv)} ms` : undefined, detail: "Sua VFC fechou a semana abaixo da sua faixa normal: sinal de cansaço acumulado." })
  } else if (f.body.rhr !== null && f.body.rhrPrev !== null && f.body.rhr - f.body.rhrPrev >= 3) {
    out.push({ key: "rhr", icon: "heart", weight: 66, title: "FC de repouso subiu", figure: `+${Math.round(f.body.rhr - f.body.rhrPrev)} bpm`, detail: `Média de ${Math.round(f.body.rhr)} bpm, contra ${Math.round(f.body.rhrPrev)} na semana anterior.` })
  }
  if (t.volumeKg && t.prevVolumeKg && pct(t.volumeKg, t.prevVolumeKg) <= -15) {
    out.push({ key: "volume", icon: "dumbbell", weight: 55, title: "Menos volume na academia", figure: `−${Math.abs(pct(t.volumeKg, t.prevVolumeKg))}%`, detail: `${formatNumber(t.volumeKg, 0)} kg, contra ${formatNumber(t.prevVolumeKg, 0)} kg na semana anterior.` })
  }
  if (f.water.logged && f.water.reached <= 3) {
    out.push({ key: "water", icon: "drop", weight: 64, title: "Faltou água", figure: `${f.water.reached}/7`, detail: "Dias com a meta batida. Desidratação leve já custa intensidade no fim do jogo." })
  }
  if (monotony !== null && monotony > MONOTONY_ALERT) {
    out.push({ key: "monotony", icon: "repeat", weight: 62, title: "Todos os dias iguais", detail: "Faltou contraste entre dia forte e dia leve. É no dia leve que o corpo assimila." })
  }
  if (f.recovery.done < f.recovery.goal * 0.5) {
    out.push({ key: "recovery", icon: "flower", weight: 50, title: "Recuperação ativa esquecida", figure: `${Math.round(f.recovery.done)}/${f.recovery.goal} min`, detail: "Mobilidade, yoga e caminhada leve ficaram para depois." })
  }
  if (f.checkIns < 3) {
    out.push({ key: "checkin", icon: "clipboard", weight: 40, title: "Faltou me contar como você acordou", figure: `${f.checkIns}/7`, detail: "O relógio mede o corpo. Dor e disposição só você sabe dizer." })
  }
  return top(out, 3)
}

function learnings(f: WeekFacts): Insight[] {
  const out: Ranked[] = []
  const { sleepHrv, gameRhr, gameSleep } = f.patterns
  if (sleepHrv && sleepHrv.a > sleepHrv.b * 1.05) {
    out.push({
      key: "sleep-hrv", icon: "moon", weight: 90, figure: `+${pct(sleepHrv.a, sleepHrv.b)}%`,
      title: "Dormir bem muda o seu motor",
      detail: `Sua VFC média é ${Math.round(sleepHrv.a)} ms nas noites em que você bate a meta de sono e ${Math.round(sleepHrv.b)} ms nas outras.`,
    })
  }
  if (gameRhr && gameRhr.a - gameRhr.b >= 2) {
    out.push({
      key: "game-rhr", icon: "goal", weight: 85, figure: `+${Math.round(gameRhr.a - gameRhr.b)} bpm`,
      title: "O jogo cobra no dia seguinte",
      detail: "É quanto a sua FC de repouso sobe no dia depois do futebol. Esse é dia de treino leve, não de perna pesada.",
    })
  }
  if (gameSleep && gameSleep.b - gameSleep.a >= 20) {
    out.push({
      key: "game-sleep", icon: "moon", weight: 80, figure: `−${Math.round(gameSleep.b - gameSleep.a)} min`,
      title: "Você dorme menos em noite de jogo",
      detail: `São ${formatSleep(Math.round(gameSleep.a))} contra ${formatSleep(Math.round(gameSleep.b))} nas outras noites, justo quando o corpo mais precisa.`,
    })
  }
  const loads = f.days.map((d) => ({ day: d, total: d.gym + d.football + d.other })).sort((a, b) => b.total - a.total)
  if (f.load.total > 0 && f.training.trainingDays >= 3) {
    const share = Math.round(((loads[0].total + loads[1].total) / f.load.total) * 100)
    if (share >= 55) {
      out.push({
        key: "peaks", icon: "gauge", weight: 60, figure: `${share}%`,
        title: "Dois dias carregaram a semana",
        detail: `${loads[0].day.day} e ${loads[1].day.day} somaram esse tanto da carga. Proteja o sono e a véspera desses dias.`,
      })
    }
  }
  const scored = f.days.filter((d) => d.readiness !== null).sort((a, b) => b.readiness! - a.readiness!)
  if (scored.length >= 4 && scored[0].readiness! - scored.at(-1)!.readiness! >= 10) {
    const best = scored[0]
    const worst = scored.at(-1)!
    out.push({
      key: "readiness", icon: "flame", weight: 50, figure: `${best.readiness}`,
      title: `Seu melhor dia foi ${dayName(best.day)}`,
      detail: `Prontidão ${best.readiness}${best.sleepMin ? `, depois de ${formatSleep(best.sleepMin)} de sono` : ""}. O pior foi ${dayName(worst.day)}, com ${worst.readiness}${worst.sleepMin ? ` e ${formatSleep(worst.sleepMin)} dormidos` : ""}.`,
    })
  }
  return top(out, 3)
}

const DAY_NAMES: Record<string, string> = { Dom: "domingo", Seg: "segunda", Ter: "terça", Qua: "quarta", Qui: "quinta", Sex: "sexta", "Sáb": "sábado" }
export const dayName = (short: string) => DAY_NAMES[short] ?? short

function headline(f: WeekFacts, score: number | null): [string, string] {
  const t = f.training
  if (!t.trainingDays) return ["O corpo parou.", "O plano continua."]
  if (f.load.acwr !== null && !f.load.calibrating && f.load.acwr > ACWR_ALERT) return ["Você acelerou.", "Agora, controle."]
  if (f.prs.length) return ["Semana de", f.prs.length > 1 ? "recordes." : "recorde."]
  if (score !== null && score >= 85) return ["Isso é", "ser Prime."]
  if (t.games >= 2) return ["O campo", "foi seu."]
  if (t.trainingDays <= SHORT_WEEK_DAYS) return ["Semana curta.", "Fome de mais."]
  if (sleptShort(f)) return ["Treino de atleta.", "Sono, ainda não."]
  return ["Mais um tijolo", "no seu prime."]
}

/** A palavra do treinador: o que impressionou, a verdade da semana e o rumo. */
function coach(f: WeekFacts, w: Insight[], l: Insight[]): string[] {
  const t = f.training
  const name = f.firstName
  if (!t.trainingDays) {
    return [
      `${name}, essa semana não teve treino registrado. Acontece com todo atleta, e uma semana parada não apaga o que você construiu.`,
      "O que apaga é a segunda. Escolha um treino, marque o dia e apareça, mesmo que seja curto.",
    ]
  }
  const work = `${plural(t.sessions, "treino", "treinos")}${t.games ? `, ${plural(t.games, "jogo", "jogos")}` : ""} e ${formatMinutes(t.minutes)} de trabalho`
  const first = w[0]
  const praise: Record<string, string> = {
    "pr-0": `E no meio disso você bateu ${f.prs[0] ? `${kg(f.prs[0].loadKg)} no exercício ${f.prs[0].name}` : "um recorde"}. Isso não é sorte, é treino acumulado aparecendo.`,
    plan: "Você cumpriu cada dia do plano. É esse atleta chato, que não falha, que chega longe.",
    sleep: "E o que mais gostei nem foi na academia: você cuidou do sono.",
    volume: "Você empurrou mais ferro que na semana passada sem perder o controle da carga.",
    hrv: "E o corpo respondeu: sua recuperação está acima do seu normal.",
    streak: `Já são ${t.streakWeeks} semanas seguidas aparecendo. Talento abre a porta, sequência mantém você dentro.`,
    load: "E fez isso na dose certa, sem dar susto no corpo.",
    games: "Tempo de campo ninguém substitui na academia.",
  }
  const p1 = `${name}, foram ${work}. ${(first && praise[first.key]) ?? "Você apareceu, e aparecer é a primeira parte do trabalho."}`

  const truth: Record<string, string> = {
    overload: "Agora a parte séria: você subiu a carga mais rápido do que o corpo consegue assimilar. Coragem não falta. O que separa o atleta do lesionado é saber a hora de segurar.",
    sleep: "Agora a parte séria: você treina como atleta e dorme como quem não é. O músculo que você quer e a arrancada do fim do jogo são construídos dormindo.",
    hrv: "Agora a parte séria: seu corpo terminou a semana cansado. Insistir forte em cima disso só empresta rendimento da semana que vem.",
    missed: `Agora a parte séria: ${t.missed === 1 ? "um dia do plano ficou" : `${t.missed} dias do plano ficaram`} para trás. Quando o dia apertar, faça 20 minutos. Treino curto conta, treino pulado não.`,
    underload: "Agora a parte séria: o estímulo caiu. Se foi descanso planejado, aproveite. Se foi a rotina vencendo, vamos virar isso já na segunda.",
    rhr: "Fico de olho em um ponto: sua FC de repouso subiu. Pode ser cansaço, estresse ou um vírus chegando. Durma mais antes de acelerar.",
    water: "O detalhe que falta é o mais barato de todos: água. Atleta que chega seco no segundo tempo perde a dividida.",
    monotony: "Um ajuste fino: seus dias foram parecidos demais. Dia forte precisa ser forte, e dia leve precisa ser leve de verdade.",
    volume: "O volume da academia caiu. Se o futebol pesou mais, tudo bem. Só não deixe virar costume, porque é a força que protege você em campo.",
    recovery: "O que faltou foi cuidar da máquina: 15 minutos de mobilidade três vezes na semana mudam como você se sente no jogo.",
    checkin: "Só peço uma coisa: faça o check-in de manhã. Sem saber da sua dor e da sua disposição, eu trabalho com um olho fechado.",
  }
  const p2 = l[0] ? truth[l[0].key] : "Procurei um ponto fraco nos seus números e não achei nada grave. Semana assim é para repetir, não para inventar."
  const p3 = l[0]
    ? "O seu prime não chega num treino épico. Chega na soma de semanas como esta, cada uma um pouco melhor. Já deixei as missões prontas. Vamos."
    : "Agora vem o mais difícil: fazer de novo. O seu prime é isso, repetido. Já deixei as missões prontas. Vamos."
  return [p1, p2, p3]
}

function missions(f: WeekFacts, l: Insight[]): Insight[] {
  const out: Insight[] = []
  const add = (m: Insight) => {
    if (out.length < 3 && !out.some((o) => o.key === m.key)) out.push(m)
  }
  const round = (n: number) => Math.round(n / 10) * 10
  const { chronic, calibrating } = f.load
  // Semana parada: antes de qualquer ajuste, voltar a treinar.
  if (!f.training.trainingDays) add({ key: "plan", icon: "calendar", title: "Voltar com 3 dias de treino", detail: "O primeiro pode ter 20 minutos. O que importa é aparecer." })
  for (const loss of l) {
    if (loss.key === "sleep") add({ key: "sleep", icon: "moon", title: `Dormir ${formatSleep(f.sleep.target)} em 5 das 7 noites`, detail: "Comece pela véspera e pela noite do jogo." })
    if (loss.key === "overload") add({ key: "load", icon: "gauge", title: `Segurar a carga em até ${formatNumber(round(chronic * 1.3), 0)} UA`, detail: "Corte volume, não a qualidade: menos séries, mesma técnica." })
    if (loss.key === "underload") add({ key: "load", icon: "gauge", title: `Voltar para ${formatNumber(round(chronic * 0.8), 0)} a ${formatNumber(round(chronic * 1.3), 0)} UA`, detail: "Distribua em pelo menos 3 dias, sem compensar tudo num só." })
    if (loss.key === "hrv" || loss.key === "rhr") add({ key: "easy", icon: "heart", title: "Começar a semana com 2 dias leves", detail: "Só volte ao pesado quando a Prontidão disser “Treinar forte”." })
    if (loss.key === "missed") add({ key: "plan", icon: "calendar", title: "Zero dia do plano em branco", detail: "Sem tempo? A versão de 20 minutos vale." })
    if (loss.key === "water") add({ key: "water", icon: "drop", title: `Bater a água em ${Math.min(7, f.water.reached + 2)} dias`, detail: "Um copo ao acordar já resolve os primeiros 500 mL." })
    if (loss.key === "monotony") add({ key: "contrast", icon: "repeat", title: "Um dia realmente leve entre dois fortes", detail: "Mobilidade ou caminhada, e só." })
    if (loss.key === "volume") add({ key: "volume", icon: "dumbbell", title: `Voltar a ${formatNumber(Math.round(f.training.prevVolumeKg / 100) * 100, 0)} kg na academia`, detail: "Recupere as séries que ficaram de fora antes de subir a carga." })
    if (loss.key === "recovery") add({ key: "recovery", icon: "flower", title: "3 blocos de 20 min de mobilidade", detail: "Encaixe um deles no dia seguinte ao jogo." })
    if (loss.key === "checkin") add({ key: "checkin", icon: "clipboard", title: "Check-in em 5 manhãs", detail: "Trinta segundos na aba Atleta." })
  }
  if (f.prs[0] && !overloaded(f)) add({ key: "lift", icon: "trophy", title: `${f.prs[0].name}: ${kg(f.prs[0].loadKg)} × ${f.prs[0].reps + 1}`, detail: "Uma repetição a mais antes de pensar em subir o peso." })
  if (!calibrating && chronic > 0 && !overloaded(f)) add({ key: "load", icon: "gauge", title: `Carga entre ${formatNumber(round(chronic * 0.8), 0)} e ${formatNumber(round(chronic * 1.3), 0)} UA`, detail: "A faixa em que você evolui sem susto." })
  add({ key: "plan", icon: "calendar", title: `Treinar em ${Math.min(6, Math.max(3, f.training.trainingDays))} dias`, detail: "Marque os dias hoje, antes que a semana marque por você." })
  if (f.checkIns < 7) add({ key: "checkin", icon: "clipboard", title: "Check-in em 5 manhãs", detail: "Trinta segundos na aba Atleta." })
  // Semana sem nada a corrigir: a missão é proteger o que está funcionando.
  add({ key: "sleep", icon: "moon", title: `Manter ${formatSleep(f.sleep.target)} de sono em 5 noites`, detail: "É o que segura todo o resto de pé." })
  return out
}

export function buildWeekReport(f: WeekFacts): WeekReport {
  const pillars = weekPillars(f)
  const score = weekScore(pillars)
  const w = wins(f)
  const l = losses(f)
  return {
    score,
    verdict: scoreVerdict(score),
    headline: headline(f, score),
    pillars,
    wins: w,
    losses: l,
    learnings: learnings(f),
    coach: coach(f, w, l),
    missions: missions(f, l),
  }
}
