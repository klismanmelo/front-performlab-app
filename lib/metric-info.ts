import { formatNumber, formatSleep } from "./format"
import { DAY_LEVELS, SIGNAL_LABELS, type Confidence, type DayLevel, type DayReason } from "./readiness"

/**
 * Explicações dos cards (o "ⓘ" ao lado do título): o que o número significa,
 * por que está com esse valor agora e o que fazer em cada faixa.
 * Textos curtos e padrão; não substituem orientação de um profissional.
 */

export type InfoTone = "good" | "warn" | "bad" | "neutral"

export type InfoZone = {
  label: string
  /** Faixa de valores, ex.: "0,8–1,3". */
  range?: string
  /** Sugestão curta para quem está nessa faixa. */
  tip: string
  tone: InfoTone
}

export type MetricInfo = {
  title: string
  /** O que a métrica significa. */
  what: string
  /** Por que está com esse valor agora. */
  now?: string
  zones?: InfoZone[]
  /** Índice da faixa atual em `zones` (null = ainda sem dado). */
  current?: number | null
  /** Dicas gerais, para métricas sem faixas. */
  tips?: string[]
}

const n = (v: number, d = 0) => formatNumber(v, d)

/* ------------------------------ Painel ------------------------------ */

export function readinessInfo(
  score: number | null,
  level: DayLevel | null,
  reasons: DayReason[],
  confidence: Confidence,
  details: string[]
): MetricInfo {
  const used = confidence.used.map((k) => SIGNAL_LABELS[k])
  const missing = confidence.missing.map((k) => SIGNAL_LABELS[k])
  const confidenceText =
    confidence.level === "high" ? "alta" : confidence.level === "medium" ? "média" : "baixa"
  return {
    title: "Prontidão de hoje",
    what: "Nota de 0 a 100 de quão recuperado você está, comparando você com você mesmo: VFC da noite (média de 7 dias contra a sua faixa normal), FC de repouso e sono contra as suas médias, e o check-in de disposição e dor. Um dia no seu normal vale cerca de 75. O veredito junta a nota com a carga de treino (ACWR, monotonia, jogo recente) e vale o pior motivo.",
    now:
      score === null
        ? "Ainda sem dados de hoje. Faça o check-in ou sincronize o Apple Health."
        : [
            `Nota ${score} com base em: ${details.join(", ")}.`,
            `Confiança ${confidenceText}: entraram ${used.join(", ")}${missing.length ? `; faltou ${missing.join(", ")}` : ""}.`,
            reasons.length ? `Motivos: ${reasons.map((r) => r.text).join("; ")}.` : "Nenhum sinal fora do seu normal.",
          ].join(" "),
    zones: (["rest", "easy", "hard"] as const).map((k) => ({
      label: DAY_LEVELS[k].label,
      range: k === "rest" ? "< 40" : k === "easy" ? "40–59" : "≥ 60",
      tone: DAY_LEVELS[k].tone,
      tip: DAY_LEVELS[k].tip,
    })),
    current: level === null ? null : level === "rest" ? 0 : level === "easy" ? 1 : 2,
    tips: ["A nota é um apoio à decisão, não diagnóstico. Dor forte, febre ou queda de rendimento que não passa pedem um profissional de saúde."],
  }
}

export function gameVerdictInfo(level: number | null): MetricInfo {
  return {
    title: "Veredito do jogo",
    what: "Junta a Prontidão de hoje, o sono da última noite (comparado à sua média), a carga da semana (ACWR), o último jogo e a sua resposta sobre dor, lesão ou febre. O ponto de partida é a Prontidão, e cada fator só pode baixar o nível: vale o pior.",
    now: "Os cortes seguem estudos de lesão no futebol (Hägglund 2006, Bengtsson 2013, Gabbett 2016, Milewski 2014, Sonesson 2023) e o consenso de sono de 2021. São um julgamento apoiado nessas pesquisas, não um diagnóstico.",
    zones: [
      { label: "Não jogar", tone: "bad", tip: "Dor que atrapalha, febre, Prontidão abaixo de 35, ou carga acima de 1,5 somada a cansaço, sono muito curto ou jogo há menos de 48h." },
      { label: "Cuidado ao jogar", tone: "warn", tip: "Prontidão 35–54, dor leve, sono abaixo de 5h, 3 noites ruins, carga acima de 1,5, dor muscular 5+ ou jogo há menos de 72h." },
      { label: "Bom pra jogar", tone: "good", tip: "Prontidão 55–69, sono abaixo de 6h ou bem abaixo da média, carga 1,3–1,5, jogo há 3–4 dias ou sem check-in." },
      { label: "Excelente pra jogar", tone: "good", tip: "Prontidão 70+ sem nenhum fator de alerta." },
      { label: "Craque da partida", tone: "good", tip: "Prontidão 85+, sono na média ou acima, carga 0,8–1,3, sem dor e sem jogo nos últimos 4 dias." },
    ],
    current: level,
  }
}

export function acwrInfo(ratio: number | null, acute: number, chronic: number, calibrating: boolean): MetricInfo {
  return {
    title: "Carga aguda : crônica",
    what: "Compara a carga dos últimos 7 dias (aguda) com a média semanal das últimas 4 semanas (crônica). Mostra se o treino está subindo rápido demais para o que o corpo está acostumado.",
    now:
      ratio === null
        ? "Ainda não há carga nas últimas 4 semanas. Registre treinos ou importe do Apple Health."
        : `Últimos 7 dias: ${n(acute)} de carga. Média semanal de 28 dias: ${n(chronic)}. ${n(acute)} ÷ ${n(chronic)} = ${n(ratio, 2)}.${
            calibrating ? " Com menos de ~4 semanas de histórico o número ainda oscila bastante." : ""
          }`,
    zones: [
      { label: "Abaixo do ideal", range: "< 0,8", tone: "warn", tip: "Treinando menos que o seu normal. Se não for semana de descanso, aumente aos poucos (até ~10% por semana)." },
      { label: "Zona ideal", range: "0,8–1,3", tone: "good", tip: "Carga equilibrada. Mantenha a progressão gradual." },
      { label: "Atenção", range: "1,3–1,5", tone: "warn", tip: "A carga subiu rápido. Segure a intensidade e capriche no sono e na recuperação." },
      { label: "Risco alto", range: "> 1,5", tone: "bad", tip: "Pico de carga ligado a mais risco de lesão. Reduza volume ou intensidade nos próximos dias." },
    ],
    current: ratio === null || calibrating ? null : ratio < 0.8 ? 0 : ratio <= 1.3 ? 1 : ratio <= 1.5 ? 2 : 3,
  }
}

export function weekSessionsInfo(done: number, planned: number): MetricInfo {
  return {
    title: "Sessões na semana",
    what: "Dias com treino nesta semana contra os dias planejados. Um treino diferente do plano também conta como feito.",
    now: `${done} de ${planned} ${planned === 1 ? "dia feito" : "dias feitos"} até agora.`,
    zones: [
      { label: "Faltam treinos", tone: "warn", tip: "Encaixe os que faltam, mesmo que mais curtos. Consistência vale mais que o treino perfeito." },
      { label: "Plano cumprido", tone: "good", tip: "Ótimo. Mantenha a rotina e respeite os dias de descanso." },
    ],
    current: planned === 0 ? null : done >= planned ? 1 : 0,
  }
}

export function sleepInfo(
  minutes: number | null,
  efficiency: number | null,
  avg7: number | null,
  target: number,
  personal: boolean
): MetricInfo {
  const poor = minutes !== null && (minutes < 360 || (efficiency !== null && efficiency < 85))
  const ratio = minutes === null ? null : minutes / target
  return {
    title: "Sono",
    what: `Horas dormidas na última noite e eficiência (tempo dormindo ÷ tempo na cama), vindos do Apple Health. A meta é a sua média de 28 noites, nunca abaixo de 7h${personal ? "" : " (até lá, 8h)"}.`,
    now:
      minutes === null
        ? "Nenhuma noite registrada. O sono só é gravado quando você dorme com o Apple Watch."
        : `Última noite: ${formatSleep(minutes)}${efficiency !== null ? `, eficiência ${Math.floor(efficiency)}%` : ""}. Sua meta: ${formatSleep(target)}.${
            avg7 !== null ? ` Média de 7 dias: ${formatSleep(avg7)}.` : ""
          }`,
    zones: [
      { label: "Noite ruim", range: "< 80% da meta, < 6h ou < 85%", tone: "bad", tip: "Evite treino intenso hoje. Deite mais cedo e corte tela e cafeína à noite." },
      { label: "Um pouco abaixo", range: "80–100% da meta", tone: "warn", tip: "Dá para treinar. Tente dormir 30–60 min a mais." },
      { label: "Na meta", range: "≥ 100% da meta", tone: "good", tip: "Mantenha horários regulares para dormir e acordar." },
    ],
    current: ratio === null ? null : poor || ratio < 0.8 ? 0 : ratio < 1 ? 1 : 2,
  }
}

export function hrvInfo(
  rolling: number | null,
  today: number | null,
  normal: { low: number; mean: number; high: number } | null,
  source: "night" | "day"
): MetricInfo {
  return {
    title: "VFC (variabilidade da FC)",
    what: `Variação entre um batimento e outro (SDNN, em ms). Mais alta costuma indicar corpo recuperado. O app usa a média dos últimos 7 dias${
      source === "night" ? " das leituras feitas dormindo" : ""
    } e compara com a sua faixa normal (seus 60 dias, média ± meio desvio). Compare só com você mesmo, não com outras pessoas.`,
    now:
      rolling === null
        ? normal
          ? `Poucas leituras nos últimos 7 dias${today !== null ? ` (hoje ${n(today)} ms)` : ""}. A tendência precisa de 3 dias com leitura.`
          : "Calibrando: a faixa normal aparece depois de 10 dias com leitura."
        : `Média de 7 dias: ${n(rolling)} ms. Sua faixa normal: ${n(normal!.low)}–${n(normal!.high)} ms${today !== null ? `. Hoje: ${n(today)} ms` : ""}.`,
    zones: [
      { label: "Abaixo do normal", range: normal ? `< ${n(normal.low)} ms` : undefined, tone: "warn", tip: "Sinal de cansaço, estresse ou doença. Prefira treino leve e durma bem." },
      { label: "No seu normal", range: normal ? `${n(normal.low)}–${n(normal.high)} ms` : undefined, tone: "good", tip: "Siga o plano." },
      { label: "Acima do normal", range: normal ? `> ${n(normal.high)} ms` : undefined, tone: "good", tip: "Boa recuperação. Bom dia para treino forte." },
    ],
    current: rolling === null || !normal ? null : rolling < normal.low ? 0 : rolling <= normal.high ? 1 : 2,
  }
}

export function rhrInfo(today: number | null, normal: number | null): MetricInfo {
  const delta = today !== null && normal ? today - normal : null
  return {
    title: "FC de repouso",
    what: "Batimentos por minuto em repouso, medidos pelo Apple Watch. Subir acima do seu normal (média de 60 dias) costuma indicar cansaço acumulado, estresse ou doença chegando.",
    now:
      today === null
        ? "Sem leitura hoje."
        : normal
          ? `Hoje ${n(today)} bpm; seu normal é ${n(normal)} bpm (${delta! >= 0 ? "+" : "−"}${n(Math.abs(delta!))}).`
          : `Hoje ${n(today)} bpm. A comparação começa depois de 10 dias de leituras.`,
    zones: [
      { label: "No normal", range: "até +2 bpm", tone: "good", tip: "Recuperação em dia. Siga o plano." },
      { label: "Fique de olho", range: "+3 a +4 bpm", tone: "warn", tip: "Hidrate, durma bem e evite exagerar hoje." },
      { label: "Acima do normal", range: "≥ +5 bpm", tone: "bad", tip: "Reduza a intensidade hoje. Se vier com outros sintomas, descanse." },
    ],
    current: delta === null ? null : delta < 3 ? 0 : delta < 5 ? 1 : 2,
  }
}

export function waterInfo(todayMl: number | null, goalMl: number, extraLabel: string | null): MetricInfo {
  const pct = todayMl === null ? null : (todayMl / goalMl) * 100
  return {
    title: "Água",
    what: "Água registrada hoje (aqui no app ou no app Saúde) contra a sua meta: 35 mL por kg de peso (entre 2 e 4,5 L), com um extra em dia de treino ou jogo e em dia de calor (previsão da sua cidade e clima dos jogos).",
    now:
      todayMl === null
        ? "Nada registrado hoje. Toque em +250 ou +500 mL a cada copo ou garrafa."
        : `${n(todayMl / 1000, 1)} L de ${n(goalMl / 1000, 1)} L (${n(Math.min(pct!, 999))}%)${extraLabel ? `, meta maior hoje (${extraLabel})` : ""}.`,
    zones: [
      { label: "Bem abaixo", range: "< 50%", tone: "bad", tip: "Beba um copo agora e deixe a garrafa à vista." },
      { label: "Quase lá", range: "50–99%", tone: "warn", tip: "Distribua o que falta até a noite." },
      { label: "Meta batida", range: "≥ 100%", tone: "good", tip: "Mantenha. Em dia quente ou de jogo, beba um pouco mais." },
    ],
    current: pct === null ? null : pct < 50 ? 0 : pct < 100 ? 1 : 2,
  }
}

export function activeRecoveryInfo(doneMin: number, goalMin: number, reason: string | null): MetricInfo {
  const pct = (doneMin / goalMin) * 100
  return {
    title: "Recuperação ativa",
    what:
      "Minutos de yoga, alongamento, mobilidade, respiração e caminhada leve na semana (segunda a domingo), contra uma meta que começa em 60 min e sobe com o desgaste: +20 min por jogo, +15 por treino bem mais pesado que o normal, +15 com dívida de sono e +15 com a carga subindo rápido (até 150 min). Conta o que vem do Apple Watch (yoga, pilates, flexibilidade, desaquecimento, mente e corpo; caminhada com FC baixa, até 30 min por dia) e o registro rápido daqui. Não entra na nota da Prontidão: se ajuda, aparece na VFC, no sono e na disposição. Também fica fora da carga de treino.",
    now: `${n(doneMin)} de ${n(goalMin)} min na semana (${n(Math.min(pct, 999))}%)${reason ? `. Meta maior (${reason})` : ""}.`,
    zones: [
      { label: "Pouco", range: "< 50%", tone: "warn", tip: "Encaixe 15 min de mobilidade hoje, de preferência no dia depois do jogo." },
      { label: "Quase lá", range: "50–99%", tone: "neutral", tip: "Mais uma sessão curta fecha a semana." },
      { label: "Meta batida", range: "≥ 100%", tone: "good", tip: "Mantenha. Antes de jogo, só mobilidade dinâmica." },
    ],
    current: pct < 50 ? 0 : pct < 100 ? 1 : 2,
  }
}

/** Faixas para variação semana contra semana (volume, esforço). */
function changeZones(drop: string, steady: string, rise: string): InfoZone[] {
  return [
    { label: "Queda grande", range: "< −20%", tone: "warn", tip: drop },
    { label: "Estável", range: "−20% a +20%", tone: "good", tip: steady },
    { label: "Subida rápida", range: "> +20%", tone: "warn", tip: rise },
  ]
}
const changeZone = (pct: number | null) => (pct === null ? null : pct < -20 ? 0 : pct <= 20 ? 1 : 2)

export function volumeInfo(volume: number, changePct: number | null): MetricInfo {
  return {
    title: "Volume academia (7d)",
    what: "Soma de repetições × carga de todas as séries de academia dos últimos 7 dias. Mostra quanto trabalho você fez.",
    now:
      changePct === null
        ? `${n(volume)} kg nos últimos 7 dias. Sem a semana anterior para comparar.`
        : `${n(volume)} kg nos últimos 7 dias, ${changePct >= 0 ? "+" : "−"}${n(Math.abs(changePct))}% em relação aos 7 dias anteriores.`,
    zones: changeZones(
      "Normal em semana de descanso. Se não for, retome o volume aos poucos.",
      "Bom ritmo. Evolua com pequenos aumentos de carga ou reps.",
      "Suba no máximo 10–20% por semana para evitar sobrecarga."
    ),
    current: changeZone(changePct),
  }
}

export function footballWeekInfo(games: number, minutes: number): MetricInfo {
  return {
    title: "Futebol (7d)",
    what: "Jogos de futebol nos últimos 7 dias, registrados no app ou gravados no Apple Watch.",
    now: games ? `${games} ${games === 1 ? "jogo" : "jogos"}, ${minutes} min em campo.` : "Nenhum jogo nos últimos 7 dias.",
    tips: [
      "No dia seguinte ao jogo, evite treino pesado de perna.",
      "Dois ou mais jogos na semana: reduza o volume da academia.",
    ],
  }
}

export function weightInfo(hint: string): MetricInfo {
  return {
    title: "Peso em jejum",
    what: "Peso mais recente, do check-in ou do Apple Health. A variação compara com 4 semanas atrás.",
    now: hint,
    tips: [
      "Pese em jejum, no mesmo horário, depois de ir ao banheiro.",
      "Olhe a tendência de semanas, não o dia a dia: água e sal mudam o peso de um dia para o outro.",
    ],
  }
}

export function liftInfo(name: string | null, current: number | null, change: number | null): MetricInfo {
  return {
    title: name ? `${name} (1RM estimado)` : "Força (1RM estimado)",
    what: "Carga máxima estimada para 1 repetição, calculada pelas suas melhores séries (fórmula de Epley: carga × (1 + reps ÷ 30)). É o exercício com maior 1RM nas últimas 4 semanas.",
    now:
      current === null
        ? "Registre séries com carga e repetições para calcular."
        : change === null
          ? `${n(current)} kg. A comparação com 4 semanas atrás aparece com mais histórico.`
          : `${n(current)} kg, ${change >= 0 ? "+" : "−"}${n(Math.abs(change))} kg em 4 semanas.`,
    zones: [
      { label: "Caiu", tone: "warn", tip: "Pode ser fadiga. Cheque sono e carga semanal; uma semana mais leve ajuda." },
      { label: "Estável", tone: "neutral", tip: "Tente subir 1 repetição ou 2,5 kg nas séries principais." },
      { label: "Subindo", tone: "good", tip: "Siga a progressão e mantenha a técnica." },
    ],
    current: change === null ? null : change < 0 ? 0 : change === 0 ? 1 : 2,
  }
}

/* --------------------------- Atividades (Strava) --------------------------- */

export function activeTimeInfo(value: string, count: number): MetricInfo {
  return {
    title: "Tempo em atividade (7d)",
    what: "Tempo em movimento somado de todas as atividades dos últimos 7 dias (Strava e Apple Watch).",
    now: `${value} em ${count} ${count === 1 ? "atividade" : "atividades"}.`,
    tips: ["A OMS recomenda pelo menos 150 a 300 min de atividade por semana.", "Para evoluir, aumente o tempo aos poucos, sem picos."],
  }
}

export function relativeEffortInfo(effort: number | null, changePct: number | null): MetricInfo {
  return {
    title: "Esforço relativo (7d)",
    what: "Pontuação do Strava baseada no tempo em cada zona de frequência cardíaca. Quanto mais tempo em FC alta, maior. Aqui é a soma dos últimos 7 dias.",
    now:
      effort === null
        ? "O Strava não enviou esforço relativo (o recurso é da assinatura)."
        : changePct === null
          ? `${n(effort)} pontos nos últimos 7 dias.`
          : `${n(effort)} pontos, ${changePct >= 0 ? "+" : "−"}${n(Math.abs(changePct))}% em relação aos 7 dias anteriores.`,
    zones: changeZones(
      "Semana bem mais leve. Ótimo se for descanso; senão, retome aos poucos.",
      "Esforço parecido com o da semana anterior. Bom equilíbrio.",
      "Esforço subiu rápido. Inclua um dia leve e cuide do sono."
    ),
    current: changeZone(changePct),
  }
}

export function avgHrInfo(avgHr: number | null, maxHr: number | null): MetricInfo {
  return {
    title: "FC média (7d)",
    what: "Frequência cardíaca média das atividades dos últimos 7 dias, ponderada pelo tempo de cada uma.",
    now: avgHr === null ? "Nenhuma atividade com frequência cardíaca." : `Média ${avgHr} bpm${maxHr ? `, pico de ${maxHr} bpm` : ""}.`,
    tips: [
      "Média alta toda semana pode indicar pouco treino leve: inclua sessões tranquilas.",
      "Para a mesma atividade, FC caindo com o tempo é sinal de melhor condicionamento.",
    ],
  }
}

/** Como sprints e arrancadas são contados (vale para o Painel e a Evolução). */
const SPRINT_RULE =
  "Sprint é um tiro de pelo menos 2 s acima do seu limite: 80% da sua maior velocidade no jogo, nunca abaixo de 18 km/h. Arrancada é uma aceleração forte (≥ 2 m/s², cerca de 7 km/h a mais em 1 s), mesmo sem chegar à velocidade de sprint."

const GPS_TIP =
  "\"GPS falhou\" quer dizer que a gravação não acompanhou você em campo (celular parado no banco, relógio sem GPS ou sem sinal). Grave o jogo no relógio, como atividade ao ar livre e com GPS ligado."

export function footballFieldInfo(d: {
  km: number
  games: number
  /** Jogos em que o GPS deu para medir sprints. */
  measured: number
  /** Jogos em que o GPS não acompanhou o atleta. */
  poorGps: number
  sprints: number
  accelerations: number
  /** Limite de sprint de cada jogo medido, em km/h. */
  sprintKmh: number[]
}): MetricInfo {
  const games = `${d.games} ${d.games === 1 ? "jogo" : "jogos"}`
  const limits = d.sprintKmh.length
    ? Math.min(...d.sprintKmh) === Math.max(...d.sprintKmh)
      ? ` (limite de ${n(d.sprintKmh[0])} km/h)`
      : ` (limite de ${n(Math.min(...d.sprintKmh))} a ${n(Math.max(...d.sprintKmh))} km/h)`
    : ""
  const efforts = d.measured
    ? `, ${d.sprints} sprints${limits} e ${d.accelerations} arrancadas`
    : d.poorGps
      ? ", sem sprints porque o GPS não acompanhou você"
      : ", sem dados de velocidade para contar sprints"
  const missing =
    d.measured && d.poorGps ? ` ${d.poorGps} ${d.poorGps === 1 ? "jogo ficou" : "jogos ficaram"} de fora porque o GPS não acompanhou você.` : ""
  return {
    title: "Futebol em campo (7d)",
    what: `Distância, sprints e arrancadas nos jogos dos últimos 7 dias, pelo GPS do Strava ou do Apple Watch. ${SPRINT_RULE}`,
    now: d.games ? `${n(d.km, 1)} km em ${games}${efforts}.${missing}` : "Nenhum jogo nos últimos 7 dias.",
    tips: [
      "Treino de tiros curtos e resistência ajuda a aumentar distância e sprints por jogo.",
      "Em campo pequeno (society, futsal) é normal ter poucos sprints e muitas arrancadas.",
      GPS_TIP,
    ],
  }
}

/* ------------------------------ Gráficos e Evolução ------------------------------ */

export const weeklyLoadInfo: MetricInfo = {
  title: "Carga semanal",
  what: "Soma da carga de cada semana: duração (min) × esforço percebido (RPE 1–10). Sem RPE (Apple Watch), o esforço é estimado pela FC média.",
  tips: [
    "Aumente a carga aos poucos, no máximo 10–20% por semana.",
    "A cada 3–4 semanas puxadas, faça uma semana mais leve.",
    "Barras muito diferentes de uma semana para outra aumentam o risco de lesão.",
  ],
}

export const strengthInfo: MetricInfo = {
  title: "Força · 1RM estimado",
  what: "Melhor 1RM estimado de cada semana nos exercícios principais (carga × (1 + reps ÷ 30)).",
  tips: [
    "Linha subindo = ganho de força.",
    "Linha parada por 3+ semanas: mude repetições, carga ou o exercício.",
    "Linha caindo: reveja sono, alimentação e carga total.",
  ],
}

export const personalRecordsInfo: MetricInfo = {
  title: "Recordes pessoais",
  what: "Sua melhor série de cada exercício: a de maior 1RM estimado nos exercícios com carga, ou a de mais reps, altura, tempo ou distância nos outros.",
  tips: ["Recordes aparecem melhor em dias de prontidão alta. Não force em dia ruim."],
}

export const shapeInfo: MetricInfo = {
  title: "Shape · medidas",
  what: "Medidas corporais (a cada 2 semanas) e peso em jejum. Mostra se a mudança vem de músculo ou gordura.",
  tips: [
    "Meça sempre no mesmo horário e com a fita no mesmo ponto.",
    "Braço e peitoral subindo com cintura estável indica ganho de massa magra.",
    "Cintura subindo rápido: reveja a alimentação.",
  ],
}

export const footballGamesInfo: MetricInfo = {
  title: "Futebol · por jogo",
  what: `Distância (km), sprints e arrancadas de cada jogo gravado no Strava. ${SPRINT_RULE}`,
  tips: [
    "O limite de sprint acompanha você: quanto mais rápido você fica, mais alto ele sobe.",
    GPS_TIP,
    "Compare jogos de mesma duração.",
    "Queda de distância e sprints com prontidão baixa costuma ser cansaço, não falta de condicionamento.",
  ],
}

export function sleepChartInfo(avgHours: number | null, poorNights: number): MetricInfo {
  return {
    title: "Sono · horas por noite",
    what: "Horas de sono por noite, separadas por estágio (profundo, leve, REM), com a média móvel de 7 dias.",
    now: avgHours === null ? "Sem noites neste período." : `Média de ${formatSleep(avgHours * 60)} e ${poorNights} ${poorNights === 1 ? "noite ruim" : "noites ruins"} (< 6h ou eficiência < 85%).`,
    zones: [
      { label: "Pouco sono", range: "< 7h", tone: "warn", tip: "Antecipe o horário de deitar em 30 min e corte tela antes de dormir." },
      { label: "Bom", range: "7h–8h", tone: "good", tip: "Busque chegar a 8h em semanas de treino pesado." },
      { label: "Ótimo", range: "≥ 8h", tone: "good", tip: "Mantenha a rotina de horários." },
    ],
    current: avgHours === null ? null : avgHours < 7 ? 0 : avgHours < 8 ? 1 : 2,
  }
}

export const hrvChartInfo: MetricInfo = {
  title: "VFC (SDNN)",
  what: "Variabilidade da frequência cardíaca por dia, com a média de 7 dias. Mais alta costuma indicar corpo mais recuperado.",
  tips: [
    "Olhe a média de 7 dias: o valor de um dia oscila muito.",
    "Média caindo por vários dias: alivie o treino e priorize o sono.",
    "Média subindo: o corpo está se adaptando bem.",
  ],
}

export const rhrChartInfo: MetricInfo = {
  title: "FC de repouso",
  what: "Batimentos em repouso por dia, com a média de 7 dias.",
  tips: [
    "Média descendo ao longo de semanas = melhor condicionamento.",
    "Subida de 5 bpm ou mais acima do normal: sinal de cansaço, estresse ou doença.",
  ],
}

export function waterChartInfo(avgL: number | null, goalL: number, onGoal: number, days: number): MetricInfo {
  const pct = avgL === null ? null : (avgL / goalL) * 100
  return {
    title: "Água · litros por dia",
    what: "Água registrada por dia (no app ou no app Saúde), com a linha da sua meta-base. Barras cheias: meta batida.",
    now: avgL === null ? "Sem água registrada neste período." : `Média de ${n(avgL, 1)} L; meta batida em ${onGoal} de ${days} dias.`,
    zones: [
      { label: "Abaixo da meta", range: "< 80%", tone: "warn", tip: "Crie lembretes: um copo ao acordar e em cada refeição." },
      { label: "Perto da meta", range: "80–99%", tone: "neutral", tip: "Falta pouco. Leve a garrafa para o treino." },
      { label: "Na meta", range: "≥ 100%", tone: "good", tip: "Mantenha o hábito." },
    ],
    current: pct === null ? null : pct < 80 ? 0 : pct < 100 ? 1 : 2,
  }
}

export function frequencyInfo(perWeek: number, weeks: number): MetricInfo {
  return {
    title: "Frequência média",
    what: "Média de treinos por semana nas últimas 12 semanas (ou desde o início do registro).",
    now: `${n(perWeek, 1)} treinos por semana em ${weeks} ${weeks === 1 ? "semana" : "semanas"}.`,
    zones: [
      { label: "Baixa", range: "< 3", tone: "warn", tip: "Para evoluir, busque pelo menos 3 treinos por semana." },
      { label: "Boa", range: "3–5", tone: "good", tip: "Frequência ideal para ganhar força e condicionamento." },
      { label: "Alta", range: "> 5", tone: "warn", tip: "Garanta 1–2 dias de descanso por semana." },
    ],
    current: perWeek < 3 ? 0 : perWeek <= 5 ? 1 : 2,
  }
}

export function missedInfo(missed: number): MetricInfo {
  return {
    title: "Treinos perdidos",
    what: "Treinos planejados que não foram feitos (nem trocados por outro) nas últimas 12 semanas.",
    now: `${missed} ${missed === 1 ? "treino perdido" : "treinos perdidos"} em 12 semanas.`,
    zones: [
      { label: "Ótimo", range: "0–2", tone: "good", tip: "Rotina consistente. Continue assim." },
      { label: "Atenção", range: "3–6", tone: "warn", tip: "Se um dia ficar difícil, troque por um treino curto em vez de pular." },
      { label: "Muitos", range: "> 6", tone: "bad", tip: "O plano pode estar pesado para a sua rotina. Reduza os dias planejados." },
    ],
    current: missed <= 2 ? 0 : missed <= 6 ? 1 : 2,
  }
}

export function gameDistanceInfo(
  avgKm: number | null,
  games: number,
  avgSprints: number | null,
  avgAccel: number | null = null,
  poorGps = 0
): MetricInfo {
  const efforts =
    avgSprints !== null ? `, ${n(avgSprints)} sprints e ${n(avgAccel ?? 0)} arrancadas por jogo` : ""
  const missing = poorGps ? ` ${poorGps} ${poorGps === 1 ? "jogo ficou" : "jogos ficaram"} sem sprints porque o GPS não acompanhou você.` : ""
  return {
    title: "Distância por jogo",
    what: "Média de distância percorrida por jogo no período, pelo GPS do Strava.",
    now: avgKm === null ? "Sem jogos no período." : `${n(avgKm, 1)} km por jogo em ${games} ${games === 1 ? "jogo" : "jogos"}${efforts}.${missing}`,
    tips: [
      "Corrida contínua leve e treinos intervalados aumentam a distância por jogo.",
      "Compare jogos de duração parecida.",
    ],
  }
}

export function maxSpeedInfo(kmh: number | null, game: string | null): MetricInfo {
  return {
    title: "Velocidade máxima",
    what: "Maior velocidade registrada pelo GPS em um jogo do período.",
    now: kmh === null ? "Sem jogos no período." : `${n(kmh, 1)} km/h${game ? ` em ${game}` : ""}.`,
    tips: [
      "Tiros curtos (10–30 m) e treino de força de perna ajudam a ganhar velocidade.",
      "Picos isolados muito altos podem ser erro de GPS.",
    ],
  }
}
