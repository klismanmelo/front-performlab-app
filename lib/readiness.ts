/*
 * Matemática da Prontidão: regras puras (sem banco), usadas pelo Painel.
 *
 * Cada número compara o atleta com ele mesmo. As fórmulas, os limites e as
 * referências estão explicados no documento "Prime Atleta: cálculos da
 * Prontidão" (link no README, seção Prontidão); mudou uma regra aqui, atualize lá também.
 *
 * - VFC: média de 7 dias do logaritmo da VFC da noite contra a faixa normal
 *   do atleta (média de 60 dias ± 0,5 desvio). Plews 2012 e 2013, Buchheit 2014.
 * - FC de repouso: hoje contra a média de 60 dias. Buchheit 2014.
 * - Sono: última noite contra a média pessoal (mínimo de 7h). Walsh 2021, Watson 2015.
 * - Carga: monotonia e strain (Foster 1998), ACWR (Gabbett 2016, Impellizzeri 2020).
 * - Veredito: nenhum sinal decide sozinho; o pior motivo vale (Meeusen 2013, Bourdon 2017).
 *
 * É apoio à decisão, não diagnóstico.
 */
import { addDays } from "./dates"

/* --------------------------------- Básico ---------------------------------- */

export type DayValue = { key: string; value: number }
export type Stats = { mean: number; sd: number; n: number }

/** Média e desvio padrão amostral (n − 1). */
export function stats(values: number[]): Stats | null {
  const n = values.length
  if (!n) return null
  const mean = values.reduce((a, v) => a + v, 0) / n
  const sd = n > 1 ? Math.sqrt(values.reduce((a, v) => a + (v - mean) ** 2, 0) / (n - 1)) : 0
  return { mean, sd, n }
}

/** Valores com dia entre `fromKey` e `toKey` (inclusive). */
export function valuesBetween(series: DayValue[], fromKey: string, toKey: string) {
  return series.filter((d) => d.key >= fromKey && d.key <= toKey).map((d) => d.value)
}

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

/** Janela da linha de base: o "normal" do atleta. */
export const BASELINE_DAYS = 60
/** Dias com dado na linha de base antes de comparar. */
export const MIN_BASELINE_DAYS = 10
/** Janela da tendência curta da VFC. */
export const ROLLING_DAYS = 7
/** Leituras na janela de 7 dias para a tendência valer. */
export const MIN_ROLLING_DAYS = 3
/** Faixa normal = média ± SWC_FACTOR × desvio (a "menor mudança que importa"). */
export const SWC_FACTOR = 0.5

/**
 * Nota de 0 a 1 de um sinal a partir do desvio padronizado (z) em relação ao
 * normal do atleta. z = 0 (dia normal) vale 0,75; cada desvio vale 0,15.
 */
export function zScoreValue(z: number) {
  return clamp01(0.75 + 0.15 * z)
}

/* ----------------------------------- VFC ----------------------------------- */

/** Desvio mínimo do ln da VFC (~4%), para uma linha de base estável demais não exagerar o z. */
const MIN_LN_SD = 0.04
/** Queda aguda: hoje abaixo de média − 1,5 desvio. */
export const HRV_ACUTE_Z = -1.5

export type HrvTrend = {
  status: "calibrating" | "insufficient" | "low" | "normal" | "high"
  /** Média de 7 dias (ms, de volta do logaritmo). */
  rolling: number | null
  /** Faixa normal do atleta, em ms. */
  normal: { low: number; mean: number; high: number } | null
  /** Desvio padronizado da média de 7 dias. */
  z7: number | null
  /** Desvio padronizado de hoje. */
  zToday: number | null
  acuteDrop: boolean
  daysInWeek: number
  baselineDays: number
}

/**
 * Tendência da VFC (Plews 2013): ln de cada dia, média dos últimos 7 dias
 * (hoje incluído) contra a faixa normal dos 60 dias anteriores.
 */
export function hrvTrend(series: DayValue[], today: string): HrvTrend {
  const ln = series.filter((d) => d.value > 0).map((d) => ({ key: d.key, value: Math.log(d.value) }))
  const base = stats(valuesBetween(ln, addDays(today, -BASELINE_DAYS), addDays(today, -1)))
  const week = valuesBetween(ln, addDays(today, -(ROLLING_DAYS - 1)), today)
  const todayLn = ln.find((d) => d.key === today)?.value ?? null
  const empty = { rolling: null, normal: null, z7: null, zToday: null, acuteDrop: false, daysInWeek: week.length }

  if (!base || base.n < MIN_BASELINE_DAYS) return { status: "calibrating", ...empty, baselineDays: base?.n ?? 0 }

  const sd = Math.max(base.sd, MIN_LN_SD)
  const swc = SWC_FACTOR * sd
  const normal = { low: Math.exp(base.mean - swc), mean: Math.exp(base.mean), high: Math.exp(base.mean + swc) }
  const zToday = todayLn === null ? null : (todayLn - base.mean) / sd
  const acuteDrop = zToday !== null && zToday <= HRV_ACUTE_Z

  if (week.length < MIN_ROLLING_DAYS) {
    return { status: "insufficient", ...empty, normal, zToday, acuteDrop, baselineDays: base.n }
  }
  const m7 = week.reduce((a, v) => a + v, 0) / week.length
  const z7 = (m7 - base.mean) / sd
  const status = m7 < base.mean - swc ? "low" : m7 > base.mean + swc ? "high" : "normal"
  return {
    status,
    rolling: Math.exp(m7),
    normal,
    z7,
    zToday,
    acuteDrop,
    daysInWeek: week.length,
    baselineDays: base.n,
  }
}

/** Nota da VFC: 2/3 a tendência de 7 dias e 1/3 o dia de hoje (quando há leitura hoje). */
export function hrvValue(t: HrvTrend) {
  if (t.z7 === null) return null
  const z = t.zToday === null ? t.z7 : (2 * t.z7 + t.zToday) / 3
  return zScoreValue(z)
}

/* ---------------------------- FC de repouso ------------------------------ */

/** FC de repouso este tanto acima da média dispara o alerta. */
export const RHR_ALERT_BPM = 5
/** Desvio mínimo da FC de repouso (bpm). */
const MIN_RHR_SD = 1

export type RhrStatus = {
  today: number | null
  mean: number | null
  delta: number | null
  z: number | null
  elevated: boolean
  baselineDays: number
}

/** FC de repouso de hoje contra a média dos 60 dias anteriores. */
export function rhrStatus(series: DayValue[], today: string): RhrStatus {
  const base = stats(valuesBetween(series, addDays(today, -BASELINE_DAYS), addDays(today, -1)))
  const value = series.find((d) => d.key === today)?.value ?? null
  if (!base || base.n < MIN_BASELINE_DAYS || value === null) {
    return {
      today: value,
      mean: base && base.n >= MIN_BASELINE_DAYS ? base.mean : null,
      delta: null,
      z: null,
      elevated: false,
      baselineDays: base?.n ?? 0,
    }
  }
  const delta = value - base.mean
  const z = delta / Math.max(base.sd, MIN_RHR_SD)
  return { today: value, mean: base.mean, delta, z, elevated: delta >= RHR_ALERT_BPM, baselineDays: base.n }
}

/** Nota da FC de repouso: acima do normal baixa a nota. */
export function rhrValue(s: RhrStatus) {
  return s.z === null ? null : zScoreValue(-s.z)
}

/* ---------------------------------- Sono ----------------------------------- */

/** Piso da meta de sono: 7h (adultos, Watson 2015). */
export const SLEEP_FLOOR_MIN = 7 * 60
/** Meta enquanto não há noites suficientes para a média pessoal. */
export const SLEEP_DEFAULT_MIN = 8 * 60
/** Janela da média pessoal de sono. */
export const SLEEP_BASELINE_DAYS = 28
const MIN_SLEEP_NIGHTS = 7
/** Noite abaixo deste tanto da meta pede um dia mais leve. */
export const SHORT_NIGHT_RATIO = 0.8
/** Dívida de sono de 7 dias que pede um dia mais leve (min). */
export const SLEEP_DEBT_ALERT_MIN = 5 * 60

export type SleepStatus = {
  /** Meta pessoal (min): média de 28 noites, nunca abaixo de 7h. */
  target: number
  personal: boolean
  lastNight: number | null
  /** Última noite ÷ meta. */
  ratio: number | null
  /** Saldo do que faltou para a meta nas últimas 7 noites (min); noites acima compensam. */
  debt7: number
}

export function sleepStatus(series: DayValue[], today: string): SleepStatus {
  const base = stats(valuesBetween(series, addDays(today, -SLEEP_BASELINE_DAYS), addDays(today, -1)))
  const personal = !!base && base.n >= MIN_SLEEP_NIGHTS
  const target = personal ? Math.max(base!.mean, SLEEP_FLOOR_MIN) : SLEEP_DEFAULT_MIN
  const lastNight = series.find((d) => d.key === today)?.value ?? null
  // Saldo da semana: noite acima da meta compensa noite abaixo (senão a simples
  // variação em torno da média já viraria "dívida").
  const debt7 = Math.max(
    0,
    valuesBetween(series, addDays(today, -(ROLLING_DAYS - 1)), today).reduce((a, v) => a + (target - v), 0)
  )
  return { target: Math.round(target), personal, lastNight, ratio: lastNight === null ? null : lastNight / target, debt7 }
}

/** Nota do sono: 3/4 a duração contra a meta pessoal e 1/4 a eficiência (85% = normal). */
export function sleepValue(s: SleepStatus, efficiency: number | null) {
  if (s.ratio === null) return null
  const duration = clamp01(0.75 + (s.ratio - 1) * 1.25)
  if (efficiency === null) return duration
  return duration * 0.75 + clamp01(0.75 + (efficiency - 85) * 0.025) * 0.25
}

/* --------------------------------- Check-in -------------------------------- */

/** Disposição 1–5: 3 (normal) vale 0,75, como um dia normal dos outros sinais. */
const ENERGY_VALUES = [0, 0.1, 0.4, 0.75, 0.9, 1]

export function energyValue(energy: number | null | undefined) {
  return energy == null ? null : ENERGY_VALUES[Math.max(1, Math.min(5, Math.round(energy)))]
}

/** Dor muscular 0–10: 0 vale 1; 2,5 vale 0,75; 10 vale 0. */
export function sorenessValue(soreness: number | null | undefined) {
  return soreness == null ? null : clamp01(1 - soreness / 10)
}

/* ---------------------------------- Nota ----------------------------------- */

export const SIGNAL_WEIGHTS = { hrv: 0.3, rhr: 0.2, sleep: 0.25, energy: 0.15, soreness: 0.15 } as const
export type SignalKey = keyof typeof SIGNAL_WEIGHTS

export const SIGNAL_LABELS: Record<SignalKey, string> = {
  hrv: "VFC",
  rhr: "FC de repouso",
  sleep: "sono",
  energy: "disposição",
  soreness: "dor muscular",
}

export type Confidence = {
  level: "high" | "medium" | "low"
  /** Soma dos pesos dos sinais que entraram (0–1). */
  coverage: number
  used: SignalKey[]
  missing: SignalKey[]
}

/**
 * Nota de 0 a 100: média ponderada dos sinais que existem hoje, com a
 * confiança dizendo quanto do peso total entrou.
 */
export function readinessScore(values: Partial<Record<SignalKey, number | null>>) {
  const keys = Object.keys(SIGNAL_WEIGHTS) as SignalKey[]
  const used = keys.filter((k) => values[k] != null)
  const coverage = used.reduce((a, k) => a + SIGNAL_WEIGHTS[k], 0)
  const score = coverage
    ? Math.round((used.reduce((a, k) => a + values[k]! * SIGNAL_WEIGHTS[k], 0) / coverage) * 100)
    : null
  const level = coverage >= 0.85 ? "high" : coverage >= 0.5 ? "medium" : "low"
  const confidence: Confidence = {
    level,
    coverage: Math.round(coverage * 100) / 100,
    used,
    missing: keys.filter((k) => values[k] == null),
  }
  return { score, confidence }
}

/* ---------------------------------- Carga ---------------------------------- */

/** ACWR acima disto: o risco aparece de forma consistente (Gabbett 2016; meta-análises). */
export const ACWR_ALERT = 1.5
/** Monotonia acima disto com carga alta precede doença e queda de rendimento (Foster 1998). */
export const MONOTONY_ALERT = 2
/** Valor máximo mostrado (semana com a mesma carga todo dia tem desvio 0). */
const MONOTONY_CAP = 5
/** Semanas anteriores usadas como normal do strain. */
const STRAIN_WEEKS = 4
/** Carga de ontem acima disto × a média dos dias de treino conta como "pesado". */
export const HEAVY_DAY_FACTOR = 1.5
/** Horas depois de um jogo de futebol em que o corpo ainda se recupera (Nédélec 2012). */
export const FOOTBALL_RECOVERY_H = 48

/** Carga de cada dia de [toKey − days + 1, toKey], com zero nos dias sem treino. */
export function dailyLoads(loadByDay: Map<string, number>, toKey: string, days: number) {
  return Array.from({ length: days }, (_, i) => loadByDay.get(addDays(toKey, i - days + 1)) ?? 0)
}

/** Semana de 7 dias: carga, monotonia (média ÷ desvio) e strain (carga × monotonia). */
export function weekLoad(loads: number[]) {
  const total = loads.reduce((a, v) => a + v, 0)
  if (!total) return { total: 0, monotony: null, strain: null }
  const mean = total / loads.length
  const sd = Math.sqrt(loads.reduce((a, v) => a + (v - mean) ** 2, 0) / loads.length)
  const monotony = sd === 0 ? MONOTONY_CAP : Math.min(mean / sd, MONOTONY_CAP)
  return { total, monotony, strain: total * monotony }
}

export type LoadSignals = {
  week: ReturnType<typeof weekLoad>
  /** Strain acima da média + 1 desvio das 4 semanas anteriores. */
  strainHigh: boolean
  strainNormal: number | null
  yesterday: number
  /** Média dos dias com treino nos 28 dias antes de hoje. */
  trainingDayMean: number | null
  heavyYesterday: boolean
}

export function loadSignals(loadByDay: Map<string, number>, today: string): LoadSignals {
  const week = weekLoad(dailyLoads(loadByDay, today, 7))
  const previous = Array.from({ length: STRAIN_WEEKS }, (_, i) =>
    weekLoad(dailyLoads(loadByDay, addDays(today, -7 * (i + 1)), 7))
  )
    .map((w) => w.strain)
    .filter((s): s is number => s !== null)
  const strainBase = previous.length >= 3 ? stats(previous) : null
  const strainNormal = strainBase ? strainBase.mean + strainBase.sd : null
  const strainHigh = week.strain !== null && strainNormal !== null && week.strain > strainNormal

  const yesterday = loadByDay.get(addDays(today, -1)) ?? 0
  const trainingDays = dailyLoads(loadByDay, addDays(today, -1), 28).filter((v) => v > 0)
  const trainingDayMean = trainingDays.length >= 4 ? trainingDays.reduce((a, v) => a + v, 0) / trainingDays.length : null
  const heavyYesterday = trainingDayMean !== null && yesterday >= HEAVY_DAY_FACTOR * trainingDayMean

  return { week, strainHigh, strainNormal, yesterday, trainingDayMean, heavyYesterday }
}

/* --------------------------------- Veredito -------------------------------- */

export type DayLevel = "hard" | "easy" | "rest"

export const DAY_LEVELS: Record<DayLevel, { label: string; tip: string; tone: "good" | "warn" | "bad" }> = {
  hard: { label: "Treinar forte", tip: "Corpo no seu normal ou melhor: bom dia para intensidade, treino pesado ou jogo.", tone: "good" },
  easy: { label: "Treinar leve", tip: "Treine com menos intensidade e volume: técnica, mobilidade, cardio leve.", tone: "warn" },
  rest: { label: "Descansar", tip: "Descanso ou recuperação ativa (caminhada, alongamento). Priorize o sono.", tone: "bad" },
}

/** Nota abaixo disto já pede leve; abaixo de REST_SCORE, descanso. */
export const EASY_SCORE = 60
export const REST_SCORE = 40

export type DayInputs = {
  score: number | null
  hrv: HrvTrend
  rhr: RhrStatus
  sleep: SleepStatus
  poorNightsStreak: boolean
  energy: number | null
  soreness: number | null
  acwr: number | null
  acwrCalibrating: boolean
  load: LoadSignals
  hoursSinceFootball: number | null
}

export type DayReason = { level: Exclude<DayLevel, "hard">; key: string; text: string }

/**
 * Veredito do dia: começa em "treinar forte" e cada motivo só pode baixar o
 * nível; vale o pior. Os motivos voltam do mais grave para o mais leve.
 */
export function decideDay(i: DayInputs) {
  const reasons: DayReason[] = []
  const rest = (key: string, text: string) => reasons.push({ level: "rest", key, text })
  const easy = (key: string, text: string) => reasons.push({ level: "easy", key, text })
  const hours = (min: number) => `${Math.floor(min / 60)}h${String(Math.round(min % 60)).padStart(2, "0")}`

  /* Corpo: dois sinais concordando pesam mais que um sozinho (Buchheit 2014). */
  const hrvDown = i.hrv.status === "low" || i.hrv.acuteDrop
  if (hrvDown && i.rhr.elevated) rest("hrv-rhr", "VFC abaixo e FC de repouso acima do seu normal ao mesmo tempo")
  else {
    if (i.hrv.acuteDrop) easy("hrv-acute", "VFC de hoje bem abaixo do seu normal")
    else if (i.hrv.status === "low") easy("hrv-low", "VFC dos últimos 7 dias abaixo da sua faixa normal")
    if (i.rhr.elevated) easy("rhr", `FC de repouso ${Math.round(i.rhr.delta!)} bpm acima do seu normal`)
  }

  /* Como o atleta se sente (Saw 2016). */
  if (i.soreness !== null && i.soreness >= 7) rest("soreness", `Dor muscular ${i.soreness}/10`)
  else if (i.soreness !== null && i.soreness >= 5) easy("soreness", `Dor muscular ${i.soreness}/10`)
  if (i.energy === 1) rest("energy", "Disposição muito baixa (1/5)")
  else if (i.energy === 2) easy("energy", "Disposição baixa (2/5)")

  /* Sono (Craven 2022, Walsh 2021). */
  if (i.poorNightsStreak) easy("sleep-streak", "3 noites ruins seguidas")
  else if (i.sleep.ratio !== null && i.sleep.ratio < SHORT_NIGHT_RATIO) {
    easy("sleep-short", `Dormiu ${hours(i.sleep.lastNight!)}, bem abaixo da sua média (${hours(i.sleep.target)})`)
  }
  if (i.sleep.debt7 >= SLEEP_DEBT_ALERT_MIN) easy("sleep-debt", `Dívida de sono de ${hours(i.sleep.debt7)} na semana`)

  /*
   * Carga (Foster 1998, Gabbett 2016, Nédélec 2012). Carga subindo rápido
   * somada a jogo há menos de 48h é o pior cenário: descanso, como no
   * veredito do dia de jogo (lib/game-day.ts).
   */
  const recentFootball = i.hoursSinceFootball !== null && i.hoursSinceFootball < FOOTBALL_RECOVERY_H
  const acwrHigh = i.acwr !== null && !i.acwrCalibrating && i.acwr > ACWR_ALERT
  const acwrText = i.acwr?.toFixed(2).replace(".", ",")
  if (recentFootball && acwrHigh) {
    rest("acwr-football", `Carga da semana em ${acwrText}, bem acima do normal, e futebol há ${Math.round(i.hoursSinceFootball!)}h`)
  } else {
    if (recentFootball) easy("football-48h", `Futebol há ${Math.round(i.hoursSinceFootball!)}h: o corpo ainda se recupera`)
    else if (i.load.heavyYesterday) easy("heavy-yesterday", "Treino bem mais pesado que o normal ontem")
    if (acwrHigh) easy("acwr", `Carga da semana subiu rápido (ACWR ${acwrText})`)
  }
  if (i.load.week.monotony !== null && i.load.week.monotony > MONOTONY_ALERT) {
    easy("monotony", "Semana repetitiva, sem dias leves (monotonia acima de 2)")
  } else if (i.load.strainHigh) easy("strain", "Desgaste da semana (strain) acima do seu normal")

  /* Nota: o resumo de todos os sinais. */
  if (i.score !== null && i.score < REST_SCORE) rest("score", `Prontidão ${i.score}: vários sinais abaixo do normal`)
  else if (i.score !== null && i.score < EASY_SCORE && !reasons.length) {
    easy("score", `Prontidão ${i.score}: sinais um pouco abaixo do normal`)
  }

  reasons.sort((a, b) => (a.level === b.level ? 0 : a.level === "rest" ? -1 : 1))
  const level: DayLevel | null = reasons.some((r) => r.level === "rest")
    ? "rest"
    : reasons.length
      ? "easy"
      : i.score === null
        ? null
        : "hard"
  return { level, reasons }
}
