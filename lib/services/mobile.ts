import { DAY_LEVELS } from "@/lib/readiness"
import { originLabels } from "@/lib/history-origin"
import { shortDateLabel } from "@/lib/dates"
import { formatNumber } from "@/lib/format"
import { goalReason } from "@/lib/water"
import { getDashboard } from "./dashboard"

/*
 * Resumo do app do iPhone (GET /api/mobile/summary). O app é só para
 * consulta rápida mais o registro de água: tudo aqui sai do mesmo cálculo do
 * Painel (getDashboard), nada é recalculado. Só escolhe os campos e deixa o
 * JSON pequeno e estável para o Swift (ios/PrimeAtletaSync/Summary.swift).
 *
 * Mudou um nome aqui? Mude também no app, ou deixe os dois por um tempo:
 * versões antigas do app continuam instaladas nos iPhones.
 */

/** Quantos treinos recentes o app mostra. */
const RECENT_LIMIT = 5

export async function getMobileSummary(userId: string) {
  const d = await getDashboard(userId)
  const level = d.readiness.level
  const night = d.recovery.lastNight
  const water = d.water
  const entries = water.entries
  const appMl = entries.reduce((a, e) => a + e.ml, 0)
  const { hrv, today, latest, averages } = d.recovery

  return {
    /** Versão do formato. Sobe só se um campo mudar de sentido. */
    version: 1,
    generatedAt: new Date().toISOString(),
    date: water.date,
    dateLabel: d.header.dateLabel,
    greeting: d.header.greeting,

    readiness: {
      score: d.readiness.score,
      /** "hard" | "easy" | "rest", ou null sem dados nem check-in. */
      level,
      headline: d.readiness.headline,
      tip: level ? DAY_LEVELS[level].tip : null,
      tone: level ? DAY_LEVELS[level].tone : null,
      reasons: d.readiness.reasons.map((r) => r.text),
      details: d.readiness.details,
      confidence: d.readiness.confidence.level,
      needsCheckIn: d.readiness.needsCheckIn,
      alerts: d.recovery.alerts,
    },

    sleep: night
      ? {
          label: night.label,
          minutes: night.sleepMinutes,
          efficiency: night.efficiency,
          bedtime: night.bedtime,
          wake: night.wake,
          poor: night.poor,
          avg7: d.recovery.averages.sleep7,
          target: d.recovery.averages.sleepTarget,
          /** Estágios em minutos (null quando o relógio não mediu). */
          deep: night.deep,
          core: night.core,
          rem: night.rem,
          awake: night.awake,
          source: night.source,
          /** "17/12": data do adesivo de compartilhar. */
          shareDate: shortDateLabel(night.key),
        }
      : null,

    vitals: {
      hrv: d.recovery.today.hrv ?? d.recovery.latest.hrv?.value ?? null,
      hrvNormal: d.recovery.averages.hrvNormal,
      rhr: d.recovery.today.rhr ?? d.recovery.latest.rhr?.value ?? null,
      rhrNormal: d.recovery.averages.rhrNormal,
      lastSync: d.recovery.lastSync,
      /* Os dois quadrinhos do card de Sono, com os mesmos textos do site (components/painel/sleep-card.tsx). */
      hrvTitle: hrv.source === "night" ? "VFC da noite (7d)" : "VFC (7d)",
      hrvValue: hrv.rolling ?? today.hrv,
      hrvHint:
        hrv.normal === null
          ? latest.hrv
            ? `Calibrando a faixa normal · última ${latest.hrv.value} ms em ${latest.hrv.day}`
            : "Sem leitura"
          : `Normal: ${formatNumber(hrv.normal.low, 0)}–${formatNumber(hrv.normal.high, 0)} ms${
              today.hrv !== null ? ` · hoje ${formatNumber(today.hrv, 0)}` : ""
            }`,
      hrvWarn: hrv.status === "low" || hrv.acuteDrop,
      rhrToday: today.rhr,
      rhrHint:
        today.rhr === null
          ? latest.rhr
            ? `Sem leitura hoje · última ${latest.rhr.value} bpm em ${latest.rhr.day}`
            : "Sem leitura"
          : averages.rhrNormal !== null
            ? `Normal: ${averages.rhrNormal} bpm`
            : "Calibrando a média (10 dias)",
      rhrWarn: today.rhrDelta !== null && today.rhrDelta >= 5,
    },

    load: {
      acwr: d.loadRatio.ratio,
      label: d.loadRatio.value,
      zone: d.loadRatio.zone,
      /** "success" | "warning" | "muted" */
      tone: d.loadRatio.tone,
      acute: d.loadRatio.acute,
      chronic: d.loadRatio.chronic,
      calibrating: d.loadRatio.calibrating,
      weekDone: d.weekSessions.done,
      weekPlanned: d.weekSessions.planned,
      /** Carga semanal (8 semanas, a última é a atual). */
      weeks: d.weeklyLoad.map((w) => ({ week: w.week, total: w.academia + w.futebol + w.outros })),
    },

    water: {
      date: water.date,
      /** Total do dia como o Painel mostra (maior entre o app e o Saúde). */
      totalMl: water.todayMl ?? 0,
      goalMl: water.goal,
      /** Registros feitos no app (web ou iPhone), para o "desfazer". */
      entries,
      appMl,
      healthMl: water.healthMl,
      reason: goalReason(water),
      alert: water.alert,
      weekDays: Object.values(water.weekReached).filter(Boolean).length,
      /** Maior sensação térmica de hoje quando o calor sobe a meta (adesivo de compartilhar). */
      apparentC: water.heat ? (water.weatherToday?.maxApparentC ?? null) : null,
      /** "18/12": data do adesivo de compartilhar. */
      shareDate: shortDateLabel(water.date),
    },

    /** Recuperação ativa da semana (yoga, alongamento, mobilidade, caminhada leve). */
    activeRecovery: {
      doneMin: d.activeRecovery.doneWeek,
      goalMin: d.activeRecovery.goal,
      reason: d.activeRecovery.reason,
      suggestion: d.activeRecovery.suggestion?.text ?? null,
      days: d.activeRecovery.days.map((x) => ({ date: x.key, day: x.day, min: x.min })),
    },

    game: d.game
      ? {
          title: d.game.title,
          kickoffLabel: d.game.kickoffLabel,
          isToday: d.game.isToday,
          registered: d.game.registered,
          verdict: d.game.verdict
            ? {
                label: d.game.verdict.label,
                tone: d.game.verdict.tone,
                message: d.game.verdict.message,
                warnings: d.game.verdict.warnings.map((w) => w.text),
              }
            : null,
        }
      : null,

    recent: d.recentSessions.slice(0, RECENT_LIMIT).map((s) => ({
      id: s.id,
      date: s.date,
      title: s.title,
      /** GYM | FOOTBALL | CARDIO | RECOVERY | OTHER */
      kind: s.kind,
      origin: originLabels[s.origin],
      durationMin: s.durationMin,
      rpe: s.rpe,
      rpeEstimated: s.rpeEstimated,
      watch: s.watch,
    })),
  }
}

export type MobileSummary = Awaited<ReturnType<typeof getMobileSummary>>
