/*
 * Dia de jogo: veredito em 5 níveis e plano de água pré e pós-jogo.
 *
 * Regras puras (sem banco), usadas pelo Painel. Os cortes vêm destes estudos:
 * - Dor ou lesão atual é o que mais prevê nova lesão no futebol amador
 *   (Sonesson 2023, RR 1,7–2,1) e lesão anterior repete 2–3x (Hägglund 2006).
 * - Jogos com 4 dias ou menos de intervalo: +32% de lesão muscular
 *   (Bengtsson 2013); 2 jogos na semana elevam muito a taxa (Dupont 2010).
 * - ACWR: o risco aparece de forma consistente acima de 1,5; a "zona ideal"
 *   0,8–1,3 é contestada (Gabbett 2016, meta-análise 2025, Impellizzeri 2020).
 *   Carga baixa + muitos sprints máximos: 3,4x mais lesões (Malone 2016).
 * - Sono curto crônico (< 8h) ~1,6–1,7x lesão em jovens (Milewski 2014,
 *   Gao 2019); uma noite ruim pesa mais no desempenho técnico (Craven 2022).
 *   O consenso de 2021 (Walsh) pede comparar com o normal do próprio atleta.
 * - O que o atleta relata (check-in) acompanha melhor o estado dele do que
 *   marcadores objetivos (Saw 2016).
 * - Aquecimento estruturado (FIFA 11+) reduz lesões em 30–39%.
 * - Água: ACSM 2007 (Sawka) e consenso do calor (Racinais 2015).
 *
 * Os números são um julgamento apoiado nessas pesquisas, não um diagnóstico.
 */

export type GameLevel = 0 | 1 | 2 | 3 | 4

export const GAME_LEVELS: { key: string; label: string; tone: "bad" | "warn" | "good" | "great" }[] = [
  { key: "nao-jogar", label: "Não jogar", tone: "bad" },
  { key: "cuidado", label: "Cuidado ao jogar", tone: "warn" },
  { key: "bom", label: "Bom pra jogar", tone: "good" },
  { key: "excelente", label: "Excelente pra jogar", tone: "great" },
  { key: "craque", label: "Craque da partida", tone: "great" },
]

/** Resposta da pergunta feita ao marcar o jogo. */
export type GameHealth = "ok" | "mild" | "limits" | "sick"
export type GameType = "casual" | "official"

export const GAME_HEALTH_OPTIONS: { value: GameHealth; label: string }[] = [
  { value: "ok", label: "Não, tudo certo" },
  { value: "mild", label: "Dor leve" },
  { value: "limits", label: "Dor que atrapalha" },
  { value: "sick", label: "Febre ou doente" },
]

/** O que fica guardado na sessão planejada (`TrainingSession.pregame`). */
export type Pregame = { type: GameType; health: GameHealth; markedAt: string }

export function readPregame(raw: unknown): Pregame | null {
  if (!raw || typeof raw !== "object") return null
  const { type, health, markedAt } = raw as Record<string, unknown>
  if (type !== "casual" && type !== "official") return null
  if (health !== "ok" && health !== "mild" && health !== "limits" && health !== "sick") return null
  return { type, health, markedAt: typeof markedAt === "string" ? markedAt : "" }
}

/* --------------------------------- Veredito -------------------------------- */

export type GameInputs = {
  /** Dia do jogo ("YYYY-MM-DD"), para escolher o texto do dia. */
  dayKey: string
  health: GameHealth
  /** Prontidão de hoje (0–100), null sem dados. */
  readiness: number | null
  hasCheckInToday: boolean
  /** Dor muscular geral do check-in de hoje (0–10). */
  soreness: number | null
  /** Sono da última noite (min), null se o Saúde não mandou. */
  sleepMin: number | null
  sleepEfficiency: number | null
  /** Média de sono dos 7 dias anteriores (min). */
  sleepAvg7: number | null
  /** 3 noites ruins seguidas (regra da Prontidão). */
  poorNightsStreak: boolean
  /** FC de repouso acima do normal (bpm), null sem base. */
  rhrDelta: number | null
  acwr: number | null
  acwrCalibrating: boolean
  /** Horas entre o último futebol feito e o início deste jogo. */
  hoursSinceFootball: number | null
  /** Hora local do início (0–23), para avisos de jogo à noite. */
  kickoffHour: number
  heatKey: "ok" | "warm" | "hot" | "danger" | null
}

export type GameNote = { text: string; tone: "bad" | "warn" | "good" }

export type GameVerdict = {
  level: GameLevel
  label: string
  tone: (typeof GAME_LEVELS)[number]["tone"]
  /** Texto principal do nível. */
  message: string
  /** Avisos específicos (o que puxou o nível para baixo e o que vigiar). */
  warnings: GameNote[]
  /** O que está a favor. */
  positives: string[]
  /** Cuidados de sempre, ajustados ao nível. */
  care: string[]
}

const MESSAGES: Record<GameLevel, string[]> = {
  0: [
    "Hoje o corpo está pedindo pausa. Jogar agora aumenta muito o risco de lesão. Se for mesmo assim, fique poucos minutos, sem sprints máximos.",
    "Melhor ficar de fora desta vez. Um jogo perdido custa bem menos que semanas parado por lesão.",
    "Os sinais de hoje não são bons para jogar. Se puder, assista, hidrate e volte mais forte no próximo.",
  ],
  1: [
    "Dá para jogar, mas sem forçar. Aquecimento caprichado, nada de arrancadas máximas no começo e saia se sentir fisgada.",
    "Jogue com o freio de mão puxado: ritmo controlado, jogadas simples e atenção a qualquer dor que aparecer.",
    "Hoje é dia de jogar com a cabeça. Escolha bem os sprints e não brigue por toda bola dividida.",
  ],
  2: [
    "Corpo em ordem para o jogo. Aqueça bem, mantenha a água em dia e jogue o seu jogo.",
    "Tudo dentro do normal para jogar. Comece num ritmo bom e vá subindo conforme o corpo responder.",
    "Bom dia para jogar. Sem exageros e com aquecimento completo, é jogo tranquilo.",
  ],
  3: [
    "Recuperado e com a carga no ponto. Pode jogar em ritmo forte desde o início.",
    "Corpo descansado e pronto. Dia para buscar o jogo, pedir a bola e acelerar.",
    "Ótimos sinais para hoje. Jogue com intensidade e aproveite o bom momento.",
  ],
  4: [
    "Sono, recuperação e carga alinhados. É dia de ser decisivo. Aproveite!",
    "Tudo a seu favor hoje. Entre ligado desde o primeiro minuto: é dia de craque.",
    "Raro ter tudo no ponto assim. Confie no corpo e faça a diferença no jogo.",
  ],
}

function pick<T>(list: T[], seed: string) {
  let h = 0
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return list[h % list.length]
}

const hm = (min: number) => {
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`
}
const ratio = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/**
 * Veredito do jogo: o ponto de partida é a Prontidão, e cada fator só pode
 * baixar o nível (vale o pior). "Craque da partida" exige tudo alinhado.
 */
export function gameVerdict(i: GameInputs): GameVerdict {
  const warnings: GameNote[] = []
  const positives: string[] = []
  let level: GameLevel
  const cap = (max: GameLevel) => {
    if (level > max) level = max
  }

  /* Ponto de partida: Prontidão */
  const r = i.readiness
  level = r === null ? 2 : r < 35 ? 0 : r < 55 ? 1 : r < 70 ? 2 : r < 85 ? 3 : 4
  if (r !== null) {
    if (r < 35) warnings.push({ tone: "bad", text: `Prontidão ${r}: o corpo ainda não se recuperou. Hoje o risco pesa mais que o jogo.` })
    else if (r < 55) warnings.push({ tone: "warn", text: `Prontidão ${r}: recuperação incompleta. Segure a intensidade.` })
    else if (r >= 70) positives.push(`Prontidão ${r}`)
  }

  /* Dor localizada, lesão ou febre (o fator que mais prevê lesão) */
  if (i.health === "sick") {
    cap(0)
    warnings.push({ tone: "bad", text: "Febre ou doença: jogar assim piora o quadro e aumenta o risco para o coração. Descanse e hidrate." })
  } else if (i.health === "limits") {
    cap(0)
    warnings.push({ tone: "bad", text: "Dor que atrapalha é o maior sinal de alerta: quem joga lesionado tem cerca de 2x mais chance de se machucar de novo." })
  } else if (i.health === "mild") {
    cap(1)
    warnings.push({ tone: "warn", text: "Dor leve: aqueça bem a região, evite chutes e arrancadas máximas no começo e pare se a dor aumentar." })
  } else positives.push("Sem dor nem lesão")

  /* Jogos seguidos */
  const h = i.hoursSinceFootball
  const recentGame = h !== null && h < 72
  if (h !== null) {
    if (h < 72) {
      cap(1)
      const days = h < 36 ? "ontem" : `há ${Math.max(2, Math.round(h / 24))} dias`
      warnings.push({ tone: "warn", text: `Você jogou ${days}. Com menos de 3 dias de descanso, posterior e quadríceps ficam mais vulneráveis: controle os sprints.` })
    } else if (h < 96) {
      cap(2)
      warnings.push({ tone: "warn", text: "Último jogo há 3 dias: o músculo ainda pode estar se recuperando. Não force o ritmo máximo o jogo todo." })
    }
  }

  /* Carga (ACWR) */
  const a = i.acwr
  if (a !== null && !i.acwrCalibrating) {
    if (a > 1.5) {
      const why = [
        r !== null && r < 45 ? "Prontidão baixa" : null,
        i.sleepMin !== null && i.sleepMin < 300 ? "pouco sono" : null,
        h !== null && h < 48 ? "jogo há menos de 2 dias" : null,
      ].filter(Boolean)
      const severe = why.length > 0
      cap(severe ? 0 : 1)
      warnings.push({
        tone: severe ? "bad" : "warn",
        text: `Carga da semana em ${ratio(a)}, bem acima do seu normal.${
          severe ? ` Somada a ${why.join(" e ")}, é o pior cenário para lesão.` : " Pico de carga pede um jogo mais controlado."
        }`,
      })
    } else if (a > 1.3) {
      cap(2)
      warnings.push({ tone: "warn", text: `Carga da semana subindo rápido (${ratio(a)}). Jogue, mas guarde energia para não passar do ponto.` })
    } else if (a < 0.8) {
      cap(3)
      warnings.push({ tone: "warn", text: `Carga da semana baixa (${ratio(a)}): falta ritmo. Muitos sprints máximos de uma vez, sem base, é o que mais machuca. Dose as arrancadas.` })
    } else positives.push(`Carga da semana no ponto (${ratio(a)})`)
  } else {
    cap(3)
  }

  /* Sono */
  const s = i.sleepMin
  const avg = i.sleepAvg7
  if (s !== null) {
    const below = avg !== null ? avg - s : 0
    if (s < 300) {
      cap(1)
      warnings.push({ tone: "warn", text: `Você dormiu ${hm(s)}. Com tão pouco sono, a técnica e a reação caem: simplifique as jogadas e evite arrancadas máximas nos primeiros 15 min.` })
    } else if (s < 360 || below >= 90) {
      cap(2)
      warnings.push({
        tone: "warn",
        text: `Você dormiu ${hm(s)}${below >= 30 && avg !== null ? `, ${hm(below)} abaixo da sua média` : ""}. A técnica pode cair: simplifique as jogadas e evite arrancadas máximas no começo.`,
      })
    } else if (s >= 420 && (avg === null || s >= avg - 15)) positives.push(`Sono de ${hm(s)}`)
  }
  if (i.poorNightsStreak) {
    cap(1)
    warnings.push({ tone: "warn", text: "3 noites ruins seguidas: o cansaço acumula. Jogue num ritmo controlado e priorize dormir cedo hoje." })
  } else if (avg !== null && avg < 420) {
    warnings.push({ tone: "warn", text: `Média de sono da semana em ${hm(avg)}. Dormir menos de 7–8h com frequência está ligado a mais lesões: tente dormir mais nos próximos dias.` })
  }

  /* Check-in */
  if (!i.hasCheckInToday) {
    cap(2)
    warnings.push({ tone: "warn", text: "Sem check-in hoje. Ele leva 30 segundos e é o que melhor mostra como você está: faça antes do jogo." })
  } else if (i.soreness !== null) {
    if (i.soreness >= 5) {
      cap(1)
      warnings.push({ tone: "warn", text: `Dor muscular ${i.soreness}/10: aqueça mais tempo e evite forçar os músculos doloridos.` })
    } else if (i.soreness <= 2) positives.push("Músculos descansados")
  }

  /* FC de repouso alta: cansaço ou doença chegando */
  if (i.rhrDelta !== null && i.rhrDelta >= 5) {
    cap(2)
    warnings.push({ tone: "warn", text: `FC de repouso ${Math.round(i.rhrDelta)} bpm acima do normal: pode ser cansaço ou o início de uma gripe. Fique atento a como se sente no aquecimento.` })
  }

  /* Calor */
  if (i.heatKey === "danger") warnings.push({ tone: "warn", text: "Calor perigoso na hora do jogo: beba em toda pausa e diminua o ritmo se sentir tontura ou dor de cabeça." })
  else if (i.heatKey === "hot") warnings.push({ tone: "warn", text: "Calor alto: o suor dobra. Siga o plano de água à risca e aproveite cada pausa para beber." })

  /* Craque da partida: tudo alinhado */
  const craque =
    r !== null &&
    r >= 85 &&
    i.health === "ok" &&
    s !== null &&
    (avg !== null ? s >= avg : s >= 450) &&
    a !== null &&
    !i.acwrCalibrating &&
    a >= 0.8 &&
    a <= 1.3 &&
    i.hasCheckInToday &&
    (i.soreness ?? 0) <= 2 &&
    (h === null || h >= 96)
  if (!craque) cap(3)

  if (r === null) warnings.push({ tone: "warn", text: "Sem dados de Prontidão hoje: o veredito usa só o que você respondeu." })

  const lvl = level as GameLevel
  return {
    level: lvl,
    label: GAME_LEVELS[lvl].label,
    tone: GAME_LEVELS[lvl].tone,
    message: pick(MESSAGES[lvl], `${i.dayKey}-${lvl}`),
    warnings: warnings.sort((x, y) => (x.tone === "bad" ? 0 : 1) - (y.tone === "bad" ? 0 : 1)),
    positives,
    care: careTips(lvl, i.kickoffHour, recentGame),
  }
}

function careTips(level: GameLevel, kickoffHour: number, recentGame: boolean) {
  const tips: string[] = []
  if (level === 0) tips.push("Se for jogar mesmo assim: jogue poucos minutos, em ritmo leve, e saia ao primeiro sinal de dor.")
  tips.push(
    level <= 1
      ? "Aquecimento de 15 min, perto do início: corrida leve, mobilidade, depois acelerações curtas subindo a intensidade."
      : "Aquecimento de 10 a 15 min perto do início, terminando com 3 ou 4 arrancadas curtas."
  )
  tips.push("Se passar mais de 15 min entre o aquecimento e o jogo, faça 2 min de reaquecimento com saltos e arrancadas.")
  tips.push("No intervalo, não fique parado: 5 min de trote e movimentos antes do 2º tempo.")
  if (level <= 1) tips.push("Sentiu fisgada na posterior ou na virilha? Pare na hora. Insistir transforma um incômodo em lesão.")
  if (kickoffHour >= 19) tips.push("Jogo à noite: evite café e energético depois das 16h e, ao chegar, banho morno, pouca tela e quarto escuro.")
  if (recentGame) tips.push("Depois do jogo, priorize sono e comida de verdade: são 2 jogos em poucos dias.")
  return tips
}

/* ------------------------------- Água do jogo ------------------------------ */

/** Suor estimado no futebol por nível de calor (L/h). Futebol: 0,3 a 2,5 L/h. */
const SWEAT_L_PER_H = { ok: 0.8, warm: 1.0, hot: 1.2, danger: 1.5 } as const
/** O que dá para beber em média durante o jogo (L/h), nas pausas e no intervalo. */
const DRINK_DURING_L_PER_H = 0.4
const DEFAULT_WEIGHT_KG = 75

/** Extra da meta do dia num dia de jogo: o suor estimado (calor fora), mínimo 750 mL. */
export function gameExtraMl(durationMin: number | null | undefined) {
  const min = durationMin && durationMin > 0 ? durationMin : 90
  const ml = SWEAT_L_PER_H.ok * (min / 60) * 1000
  return Math.max(750, Math.round(ml / 250) * 250)
}

export type WaterStep = {
  at: string
  label: string
  amount: string
  detail?: string
  /** Janela em que a água registrada conta para esta etapa (ISO, fim exclusivo). */
  from: string
  to: string
  /** Volume que marca a etapa como feita (mL). */
  targetMl: number
  /** Etapa que só vale em certos casos ("2h antes": só com urina escura). */
  optional?: boolean
}

const round50 = (ml: number) => Math.round(ml / 50) * 50

/**
 * Plano de água em horários: 4h antes (ACSM: 5–7 mL/kg), 2h antes se a urina
 * estiver escura (3–5 mL/kg), aquecimento, durante, e o pós-jogo repondo
 * ~1,5x o suor estimado menos o que deu para beber (1,25–1,5 L por kg perdido).
 */
export function gameWaterPlan(opts: {
  kickoff: Date
  durationMin: number
  weightKg: number | null
  heatKey: keyof typeof SWEAT_L_PER_H | null
  timeZone: string
}) {
  const kg = opts.weightKg ?? DEFAULT_WEIGHT_KG
  const hours = opts.durationMin / 60
  const rate = SWEAT_L_PER_H[opts.heatKey ?? "ok"]
  const sweatMl = rate * hours * 1000
  const duringMl = DRINK_DURING_L_PER_H * hours * 1000
  const postMl = Math.max(500, round50(sweatMl * 1.5 - duringMl))
  const end = new Date(opts.kickoff.getTime() + opts.durationMin * 60_000)
  const clock = (d: Date) =>
    new Intl.DateTimeFormat("pt-BR", { timeZone: opts.timeZone, hour: "2-digit", minute: "2-digit" }).format(d)
  const at = (minutesFromKickoff: number) => clock(new Date(opts.kickoff.getTime() + minutesFromKickoff * 60_000))
  const endHour = Number(new Intl.DateTimeFormat("en-US", { timeZone: opts.timeZone, hour: "numeric", hourCycle: "h23" }).format(end))
  const late = endHour >= 21 || endHour < 5
  const ml = (v: number) => (v >= 1000 ? `${(Math.round(v / 100) / 10).toLocaleString("pt-BR")} L` : `${Math.round(v)} mL`)

  const iso = (minutesFromKickoff: number) => new Date(opts.kickoff.getTime() + minutesFromKickoff * 60_000).toISOString()
  const dur = opts.durationMin
  const preMl = round50(kg * 6)
  const pre2Ml = round50(kg * 3)
  const steps: WaterStep[] = [
    { at: at(-240), label: "4h antes", amount: ml(preMl), detail: "Junto com uma refeição.", from: iso(-300), to: iso(-120), targetMl: preMl },
    {
      at: at(-120),
      label: "2h antes",
      amount: ml(pre2Ml),
      detail: "Só se a urina estiver escura.",
      from: iso(-120),
      to: iso(-40),
      targetMl: pre2Ml,
      optional: true,
    },
    { at: at(-20), label: "Aquecimento", amount: "250 mL", from: iso(-40), to: iso(0), targetMl: 250 },
    {
      at: `${at(0)}–${clock(end)}`,
      label: "Durante",
      amount: "150–250 mL a cada pausa",
      detail: "No intervalo, 250 a 500 mL.",
      from: iso(0),
      to: iso(dur),
      targetMl: Math.max(250, round50(duringMl)),
    },
  ]
  if (late) {
    const night = round50(postMl * 0.6)
    // A noite vai até umas 5h depois do fim; o que vier depois conta como manhã seguinte.
    steps.push({
      at: `até ${at(dur + 90)}`,
      label: "Depois do jogo",
      amount: ml(night),
      detail: "Com uma refeição salgada, que ajuda a segurar a água.",
      from: iso(dur),
      to: iso(dur + 300),
      targetMl: night,
    })
    steps.push({
      at: "Ao acordar",
      label: "Manhã seguinte",
      amount: ml(postMl - night),
      detail: "O resto da reposição, para não levantar de madrugada.",
      from: iso(dur + 300),
      to: iso(dur + 900),
      targetMl: postMl - night,
    })
  } else {
    steps.push({
      at: `até ${at(dur + 120)}`,
      label: "Depois do jogo",
      amount: ml(postMl),
      detail: "Aos poucos, junto com comida e um pouco de sal.",
      from: iso(dur),
      to: iso(dur + 360),
      targetMl: postMl,
    })
  }

  return {
    steps,
    sweatMl: round50(sweatMl),
    postMl,
    usedDefaultWeight: opts.weightKg === null,
  }
}

/* --------------------------- Água do jogo: feito --------------------------- */

/**
 * - done: a água registrada na janela cobriu o volume da etapa.
 * - now: é a etapa da vez (a primeira ainda aberta e não feita).
 * - missed: a janela passou sem completar (etapa opcional: "skipped").
 * - later: ainda vai chegar.
 */
export type WaterStepStatus = "done" | "now" | "missed" | "skipped" | "later"

export type WaterStepProgress = { ml: number; status: WaterStepStatus; open: boolean }

/**
 * Preenche as etapas do plano com os registros de água que têm horário (os
 * botões +250/+500/+750 do app). Cada registro conta só para a etapa em cuja
 * janela ele caiu. A água que veio do Saúde só tem o total do dia, sem
 * horário, e por isso não entra aqui.
 */
export function waterPlanProgress(
  steps: Pick<WaterStep, "from" | "to" | "targetMl" | "optional">[],
  entries: { ml: number; at: string }[],
  now: number
): WaterStepProgress[] {
  const times = entries.map((e) => ({ ml: e.ml, t: new Date(e.at).getTime() })).filter((e) => Number.isFinite(e.t))
  let focused = false
  return steps.map((s) => {
    const from = new Date(s.from).getTime()
    const to = new Date(s.to).getTime()
    const ml = times.filter((e) => e.t >= from && e.t < to).reduce((a, e) => a + e.ml, 0)
    const open = now >= from && now < to
    let status: WaterStepStatus
    if (ml >= s.targetMl) status = "done"
    else if (now >= to) status = s.optional ? "skipped" : "missed"
    else if (!focused) status = "now"
    else status = "later"
    if (status === "now") focused = true
    return { ml, status, open }
  })
}
