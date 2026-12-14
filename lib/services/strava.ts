import "server-only"

import type { ExerciseTracking, Prisma, SessionKind } from "@/generated/prisma/client"
import { prisma } from "@/lib/db"
import { formatNumber } from "@/lib/format"
import { getCurrentAthlete, getCurrentAthleteId } from "./athlete"
import { fetchWeather } from "./weather"

/*
 * Integração com a API do Strava.
 *
 * Regra de dados (política da API, seção 6.2): nada vindo do Strava fica
 * guardado além do ID da atividade. Nome, horário e tipo das atividades são
 * lidos na hora, só para escolher o vínculo, e descartados.
 */

/**
 * O Strava muda a URL base para https://api-v3.strava.com a partir de
 * 04/01/2027. Por isso ela vem do .env, com a atual como padrão.
 */
const API_BASE = (process.env.STRAVA_API_BASE_URL ?? "https://www.strava.com/api/v3").replace(/\/$/, "")

/** Renova o access token quando faltar menos que isso para expirar. */
const REFRESH_MARGIN_MS = 5 * 60 * 1000

export class StravaError extends Error {
  constructor(
    message: string,
    public status: number,
    public code: "not_connected" | "missing_scope" | "api" = "api"
  ) {
    super(message)
  }
}

/* -------------------------------- Conexão --------------------------------- */

/*
 * O Strava é uma conexão opcional, feita na tela Atleta por quem já entrou no
 * Prime Atleta. É um OAuth próprio, fora do login (Better Auth):
 * /api/integrations/strava/connect manda para a autorização do Strava e
 * /api/integrations/strava/callback grava os tokens do usuário logado.
 *
 * Escopos pedidos (separados por vírgula, como o Strava exige):
 * - read: perfil básico do atleta;
 * - activity:read_all: atividades, inclusive as privadas ("Só eu");
 * - activity:write: escrever o código da sessão e as cargas na descrição.
 */
export const STRAVA_SCOPES = "read,activity:read_all,activity:write"

export function stravaConfigured() {
  return Boolean(process.env.AUTH_STRAVA_ID && process.env.AUTH_STRAVA_SECRET)
}

/** Endereço da tela de autorização do Strava. */
export function stravaAuthorizeUrl(input: { redirectUri: string; state: string }) {
  const url = new URL("https://www.strava.com/oauth/authorize")
  url.search = new URLSearchParams({
    client_id: process.env.AUTH_STRAVA_ID ?? "",
    redirect_uri: input.redirectUri,
    response_type: "code",
    approval_prompt: "auto",
    scope: STRAVA_SCOPES,
    state: input.state,
  }).toString()
  return url.toString()
}

export type StravaConnectResult =
  | { ok: true }
  | { ok: false; reason: "missing_scope" | "other_user" | "exchange_failed" }

/**
 * Troca o código do retorno pelos tokens e liga a conta do Strava ao usuário
 * logado. `grantedScope` é o `scope` que o Strava devolve no retorno: o atleta
 * pode desmarcar permissões na tela de autorização.
 */
export async function connectStravaAccount(input: { code: string; grantedScope: string }): Promise<StravaConnectResult> {
  const userId = await getCurrentAthleteId()
  const scope = input.grantedScope.split(/[\s,]+/).filter(Boolean)
  if (!scope.includes("activity:read_all") && !scope.includes("activity:read")) {
    return { ok: false, reason: "missing_scope" }
  }

  const response = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.AUTH_STRAVA_ID ?? "",
      client_secret: process.env.AUTH_STRAVA_SECRET ?? "",
      code: input.code,
      grant_type: "authorization_code",
    }),
  }).catch((error) => {
    console.warn("[strava] sem resposta na troca do código", error)
    return null
  })
  if (!response?.ok) {
    if (response) console.warn("[strava] troca do código falhou", response.status, await response.text().catch(() => ""))
    return { ok: false, reason: "exchange_failed" }
  }
  const data = (await response.json()) as {
    access_token: string
    refresh_token: string
    expires_at: number
    athlete?: { id: number; id_str?: string }
  }
  if (!data.athlete) return { ok: false, reason: "exchange_failed" }
  const athleteId = data.athlete.id_str ?? String(data.athlete.id)

  // Uma conta do Strava fica ligada a um só usuário do Prime Atleta.
  const owner = await prisma.user.findUnique({ where: { stravaAthleteId: athleteId }, select: { id: true } })
  if (owner && owner.id !== userId) return { ok: false, reason: "other_user" }

  const token = {
    athleteId,
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: new Date(data.expires_at * 1000),
    scope: scope.join(","),
  }
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { stravaAthleteId: athleteId } }),
    prisma.stravaToken.upsert({
      where: { userId },
      create: { userId, ...token },
      update: token,
    }),
  ])
  return { ok: true }
}

/** Desliga o Strava do usuário logado. A conta do Prime Atleta continua. */
export async function disconnectStrava() {
  const user = await getCurrentAthlete()
  const token = await prisma.stravaToken.findUnique({ where: { userId: user.id } })
  if (token) {
    // Revoga o acesso no Strava (melhor esforço). /oauth/revoke é o endpoint
    // recomendado desde 06/2026 e o único aceito a partir de 01/06/2027.
    const basic = Buffer.from(`${process.env.AUTH_STRAVA_ID}:${process.env.AUTH_STRAVA_SECRET}`).toString("base64")
    await fetch("https://www.strava.com/oauth/revoke", {
      method: "POST",
      headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: token.refreshToken, token_type_hint: "refresh_token" }),
    }).catch(() => null)
  }
  await prisma.$transaction([
    prisma.stravaToken.deleteMany({ where: { userId: user.id } }),
    prisma.user.update({ where: { id: user.id }, data: { stravaAthleteId: null } }),
  ])
}

export async function getStravaStatus() {
  const userId = await getCurrentAthleteId()
  const token = await prisma.stravaToken.findUnique({ where: { userId } })
  const scopes = token?.scope.split(",") ?? []
  return {
    configured: stravaConfigured(),
    connected: Boolean(token),
    athleteId: token?.athleteId ?? null,
    canRead: scopes.includes("activity:read_all") || scopes.includes("activity:read"),
    canWrite: scopes.includes("activity:write"),
  }
}

export type StravaStatus = Awaited<ReturnType<typeof getStravaStatus>>

/* ------------------------------- Cliente HTTP ------------------------------ */

async function accessToken() {
  const userId = await getCurrentAthleteId()
  const token = await prisma.stravaToken.findUnique({ where: { userId } })
  if (!token) throw new StravaError("Strava não conectado", 401, "not_connected")
  if (token.expiresAt.getTime() - Date.now() > REFRESH_MARGIN_MS) return token.accessToken

  const response = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.AUTH_STRAVA_ID ?? "",
      client_secret: process.env.AUTH_STRAVA_SECRET ?? "",
      grant_type: "refresh_token",
      refresh_token: token.refreshToken,
    }),
  })
  if (!response.ok) {
    throw new StravaError("Não deu para renovar o acesso ao Strava. Conecte de novo na tela Atleta.", 401, "not_connected")
  }
  const data = (await response.json()) as {
    access_token: string
    refresh_token: string
    expires_at: number
  }
  // O Strava pode trocar o refresh token: o antigo deixa de valer.
  await prisma.stravaToken.update({
    where: { userId },
    data: {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: new Date(data.expires_at * 1000),
    },
  })
  return data.access_token
}

export async function stravaFetch<T>(path: string, init: { method?: "GET" | "PUT"; body?: unknown } = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  })
  if (response.status === 401 || response.status === 403) {
    const text = await response.text()
    if (/permission|scope/i.test(text)) {
      throw new StravaError("O Strava não deu permissão para isso. Entre de novo e marque todas as opções.", 403, "missing_scope")
    }
    throw new StravaError("Acesso ao Strava recusado. Entre de novo.", 401, "not_connected")
  }
  if (response.status === 429) throw new StravaError("Limite de requisições do Strava atingido. Tente em 15 min.", 429)
  if (!response.ok) throw new StravaError(`Strava respondeu ${response.status}`, 502)
  return (await response.json()) as T
}

/* -------------------------------- Atividades ------------------------------- */

type ActivitySummary = {
  id: number
  id_str?: string
  name: string
  sport_type: string
  start_date: string
  elapsed_time: number
}

type ActivityDetail = ActivitySummary & {
  description: string | null
  /** [lat, lng] do início; vazio quando a atividade não tem GPS. */
  start_latlng?: number[] | null
}

export type StravaCandidate = {
  id: string
  name: string
  sportType: string
  start: string
  elapsedMin: number
  /** 0–1: quanto a atividade bate com a sessão (só para ordenar). */
  score: number
  compatible: boolean
  linkedTo: string | null
}

const activityId = (a: ActivitySummary) => a.id_str ?? String(a.id)

async function listActivities(after: Date, before: Date) {
  const params = new URLSearchParams({
    after: String(Math.floor(after.getTime() / 1000)),
    before: String(Math.ceil(before.getTime() / 1000)),
    per_page: "50",
  })
  return stravaFetch<ActivitySummary[]>(`/athlete/activities?${params}`)
}

/** Tipos do Strava que combinam com cada tipo de sessão. */
const compatibleTypes: Record<SessionKind, string[] | null> = {
  GYM: ["WeightTraining", "Workout", "Crossfit", "HighIntensityIntervalTraining"],
  FOOTBALL: ["Soccer", "Run", "HighIntensityIntervalTraining", "Workout"],
  CARDIO: null,
  RECOVERY: ["Walk", "Yoga", "Pilates", "Workout", "Ride", "Swim"],
  OTHER: null,
}

type SessionWindow = { kind: SessionKind; start: Date; end: Date; exact: boolean }

/**
 * Janela da sessão: início = "Iniciar treino" (ou fim − duração) e fim = quando
 * salvou. `exact` é falso quando só temos o dia, e aí não há vínculo automático.
 */
function sessionWindow(s: {
  kind: SessionKind
  date: Date
  startedAt: Date | null
  durationMin: number | null
}): SessionWindow {
  const end = s.date
  if (s.startedAt) return { kind: s.kind, start: s.startedAt, end, exact: true }
  if (s.durationMin) {
    return { kind: s.kind, start: new Date(end.getTime() - s.durationMin * 60_000), end, exact: true }
  }
  return { kind: s.kind, start: new Date(end.getTime() - 60 * 60_000), end, exact: false }
}

/**
 * Regra do vínculo automático (documento de arquitetura): início a até 15 min
 * do início da atividade, ou sobreposição de pelo menos 50% do mais curto, e
 * tipo compatível.
 */
function scoreActivity(win: SessionWindow, a: ActivitySummary) {
  const aStart = new Date(a.start_date).getTime()
  const aEnd = aStart + a.elapsed_time * 1000
  const sStart = win.start.getTime()
  const sEnd = Math.max(win.end.getTime(), sStart + 60_000)

  const overlap = Math.max(0, Math.min(aEnd, sEnd) - Math.max(aStart, sStart))
  const shorter = Math.max(1, Math.min(aEnd - aStart, sEnd - sStart))
  const overlapRatio = overlap / shorter
  const startDiffMin = Math.abs(aStart - sStart) / 60_000

  const types = compatibleTypes[win.kind]
  const compatible = !types || types.includes(a.sport_type)
  const matches = win.exact && compatible && (startDiffMin <= 15 || overlapRatio >= 0.5)
  // Ordena por sobreposição e, depois, pela proximidade do início (até 12 h).
  const score = 0.7 * overlapRatio + 0.3 * Math.max(0, 1 - startDiffMin / 720)
  return { matches, compatible, score: compatible ? score : score / 4 }
}

async function sessionForLink(sessionId: string) {
  const userId = await getCurrentAthleteId()
  const session = await prisma.trainingSession.findFirst({
    where: { id: sessionId, userId },
    include: {
      exercises: {
        orderBy: { order: "asc" },
        include: {
          exercise: { select: { name: true, tracking: true } },
          sets: { where: { isWarmup: false }, orderBy: { order: "asc" } },
        },
      },
    },
  })
  return session
}

type LinkSession = NonNullable<Awaited<ReturnType<typeof sessionForLink>>>

async function linkedActivities(ids: string[]) {
  if (!ids.length) return new Map<string, string>()
  const rows = await prisma.trainingSession.findMany({
    where: { stravaActivityId: { in: ids } },
    select: { id: true, stravaActivityId: true },
  })
  return new Map(rows.map((r) => [r.stravaActivityId!, r.id]))
}

/** Atividades do Strava no mesmo período da sessão, da mais provável à menos. */
export async function candidatesForSession(sessionId: string): Promise<StravaCandidate[] | null> {
  const session = await sessionForLink(sessionId)
  if (!session) return null
  const win = sessionWindow(session)
  // Busca de 12 h antes a 12 h depois, para cobrir treino salvo bem depois.
  const activities = await listActivities(
    new Date(win.start.getTime() - 12 * 3600_000),
    new Date(win.end.getTime() + 12 * 3600_000)
  )
  const linked = await linkedActivities(activities.map(activityId))
  return activities
    .map((a) => {
      const { score, compatible } = scoreActivity(win, a)
      const owner = linked.get(activityId(a)) ?? null
      return {
        id: activityId(a),
        name: a.name,
        sportType: a.sport_type,
        start: a.start_date,
        elapsedMin: Math.round(a.elapsed_time / 60),
        score: Math.round(score * 100) / 100,
        compatible,
        linkedTo: owner === session.id ? null : owner,
      }
    })
    .sort((a, b) => b.score - a.score)
}

/* ------------------------------ Descrição ---------------------------------- */

export const sessionCode = (number: number) => `PA-${String(number).padStart(4, "0")}`

// Aceita também o bloco antigo ("PerformLab #PL-0142"), de antes da troca de nome.
const BLOCK_START = /^(Prime Atleta #PA|PerformLab #PL)-\d+/

const kg = (v: number) => `${formatNumber(v, 2)}kg`

type SetRow = LinkSession["exercises"][number]["sets"][number]

/** "3x8 72,5kg", "8x70kg, 2x6 75kg", "3x45s E/D", "3x5 60cm"... */
function setsLine(tracking: ExerciseTracking, sets: SetRow[]) {
  const piece = (s: SetRow) => {
    switch (tracking) {
      case "REPS_LOAD":
        return { reps: s.reps ?? 0, unit: s.loadKg ? kg(s.loadKg) : "" }
      case "REPS_ONLY":
        return { reps: s.reps ?? 0, unit: s.loadKg ? `+${kg(s.loadKg)}` : "" }
      case "REPS_HEIGHT":
        return { reps: s.reps ?? 0, unit: s.heightCm ? `${formatNumber(s.heightCm)}cm` : "" }
      case "TIME":
        return { reps: `${s.durationSec ?? 0}s`, unit: s.side === "BOTH" ? "E/D" : s.side === "LEFT" ? "E" : s.side === "RIGHT" ? "D" : "" }
      case "DISTANCE":
        return { reps: `${formatNumber(s.distanceM ?? 0)}m`, unit: s.durationSec ? `${s.durationSec}s` : "" }
    }
  }
  const groups: { count: number; reps: string | number; unit: string }[] = []
  for (const s of sets) {
    const p = piece(s)
    const last = groups.at(-1)
    if (last && last.reps === p.reps && last.unit === p.unit) last.count++
    else groups.push({ count: 1, ...p })
  }
  return groups.map((g) => `${g.count}x${g.reps}${g.unit ? ` ${g.unit}` : ""}`).join(", ")
}

/** Bloco que vai para a descrição da atividade. Nada do Strava entra aqui. */
export function descriptionBlock(session: LinkSession) {
  const lines = [`Prime Atleta #${sessionCode(session.number)} · ${session.title}`]
  for (const item of session.exercises) {
    if (!item.sets.length) continue
    lines.push(`${item.exercise.name} ${setsLine(item.exercise.tracking, item.sets)}`)
  }
  const extras = [
    session.rpe ? `RPE ${session.rpe}` : null,
    session.durationMin ? `${session.durationMin} min` : null,
    session.durationMin && session.rpe ? `carga ${session.durationMin * session.rpe} UA` : null,
  ].filter(Boolean)
  if (extras.length) lines.push(extras.join(" · "))
  return lines.join("\n")
}

/** Tira o bloco do Prime Atleta (se houver) e mantém o resto do que o atleta escreveu. */
function withoutBlock(description: string | null) {
  const lines = (description ?? "").split("\n")
  const start = lines.findIndex((l) => BLOCK_START.test(l.trim()))
  if (start === -1) return (description ?? "").trim()
  let end = start
  while (end < lines.length && lines[end].trim() !== "") end++
  return [...lines.slice(0, start), ...lines.slice(end)].join("\n").trim()
}

function mergeDescription(current: string | null, block: string) {
  const rest = withoutBlock(current)
  return rest ? `${rest}\n\n${block}` : block
}

/* --------------------------------- Vínculo --------------------------------- */

export type LinkResult =
  | { linked: true; activityId: string; code: string; descriptionUpdated: boolean; warning?: string }
  | { linked: false; reason: "not_connected" | "no_match" | "ambiguous" | "already_linked" | "not_found"; candidates?: number }

/**
 * Liga a sessão à atividade e escreve o código e as cargas na descrição.
 * Só o ID da atividade fica salvo no Prime Atleta.
 */
export async function linkSession(
  sessionId: string,
  stravaActivityId: string,
  method: "AUTO" | "MANUAL"
): Promise<LinkResult> {
  const session = await sessionForLink(sessionId)
  if (!session) return { linked: false, reason: "not_found" }

  const owner = await prisma.trainingSession.findFirst({
    where: { stravaActivityId, NOT: { id: session.id } },
    select: { id: true },
  })
  if (owner) return { linked: false, reason: "already_linked" }

  const activity = await stravaFetch<ActivityDetail>(`/activities/${stravaActivityId}`)
  const weather = await weatherFromActivity(session, activity)

  await prisma.trainingSession.update({
    where: { id: session.id },
    data: {
      stravaActivityId,
      stravaLinkMethod: method,
      stravaLinkedAt: new Date(),
      ...(weather ? { weather: weather as Prisma.InputJsonObject } : {}),
    },
  })

  const code = sessionCode(session.number)
  try {
    await stravaFetch(`/activities/${stravaActivityId}`, {
      method: "PUT",
      body: { description: mergeDescription(activity.description, descriptionBlock(session)) },
    })
    return { linked: true, activityId: stravaActivityId, code, descriptionUpdated: true }
  } catch (error) {
    if (error instanceof StravaError) {
      return { linked: true, activityId: stravaActivityId, code, descriptionUpdated: false, warning: error.message }
    }
    throw error
  }
}

/**
 * Clima do jogo pelo ponto de início da atividade do Strava: é o local exato,
 * então vale mais que a cidade padrão ou a localização do aparelho na hora de salvar.
 */
async function weatherFromActivity(session: LinkSession, activity: ActivityDetail) {
  if (session.kind !== "FOOTBALL") return null
  const [lat, lon] = activity.start_latlng ?? []
  if (typeof lat !== "number" || typeof lon !== "number") return null
  const span = sessionWindow(session)
  return fetchWeather({ lat, lon, name: null, source: "strava" }, span.start, span.end)
}

/** Desfaz o vínculo e tira o bloco do Prime Atleta da descrição (melhor esforço). */
export async function unlinkSession(sessionId: string) {
  const session = await sessionForLink(sessionId)
  if (!session) return false
  const activityIdToClean = session.stravaActivityId
  await prisma.trainingSession.update({
    where: { id: session.id },
    data: { stravaActivityId: null, stravaLinkMethod: null, stravaLinkedAt: null },
  })
  if (activityIdToClean) {
    try {
      const activity = await stravaFetch<ActivityDetail>(`/activities/${activityIdToClean}`)
      await stravaFetch(`/activities/${activityIdToClean}`, {
        method: "PUT",
        body: { description: withoutBlock(activity.description) },
      })
    } catch {
      // A atividade pode ter sido apagada no Strava; o vínculo já foi desfeito.
    }
  }
  return true
}

/**
 * Tenta o vínculo automático pela janela de horário. Só liga quando há uma
 * única atividade que bate; com duas ou mais, a escolha fica com o atleta.
 */
export async function autoLinkSession(sessionId: string): Promise<LinkResult> {
  const status = await getStravaStatus()
  if (!status.connected) return { linked: false, reason: "not_connected" }
  const session = await sessionForLink(sessionId)
  if (!session) return { linked: false, reason: "not_found" }
  if (session.stravaActivityId) return { linked: false, reason: "already_linked" }

  const win = sessionWindow(session)
  if (!win.exact) return { linked: false, reason: "no_match" }
  const activities = await listActivities(
    new Date(win.start.getTime() - 3 * 3600_000),
    new Date(win.end.getTime() + 3 * 3600_000)
  )
  const linked = await linkedActivities(activities.map(activityId))
  const matches = activities.filter((a) => !linked.has(activityId(a)) && scoreActivity(win, a).matches)
  if (matches.length === 0) return { linked: false, reason: "no_match" }
  if (matches.length > 1) return { linked: false, reason: "ambiguous", candidates: matches.length }
  return linkSession(session.id, activityId(matches[0]), "AUTO")
}

/**
 * Varredura das sessões concluídas sem vínculo dos últimos `days` dias. Cobre
 * o caso comum: o treino é salvo na academia e o Watch só manda a atividade
 * para o Strava depois.
 */
export async function autoLinkRecentSessions(days = 3) {
  const userId = await getCurrentAthleteId()
  const sessions = await prisma.trainingSession.findMany({
    where: {
      userId,
      status: "COMPLETED",
      stravaActivityId: null,
      date: { gte: new Date(Date.now() - days * 24 * 3600_000) },
    },
    orderBy: { date: "asc" },
    select: { id: true, number: true, title: true },
  })
  const results = []
  for (const s of sessions) {
    results.push({ sessionId: s.id, code: sessionCode(s.number), title: s.title, result: await autoLinkSession(s.id) })
  }
  return results
}

/** Sessões concluídas recentes com a situação do vínculo, para a tela Atleta. */
export async function recentSessionLinks(limit = 8) {
  const userId = await getCurrentAthleteId()
  const sessions = await prisma.trainingSession.findMany({
    where: { userId, status: "COMPLETED" },
    orderBy: { date: "desc" },
    take: limit,
    select: {
      id: true,
      number: true,
      title: true,
      kind: true,
      date: true,
      startedAt: true,
      durationMin: true,
      stravaActivityId: true,
      stravaLinkMethod: true,
    },
  })
  return sessions.map((s) => ({
    id: s.id,
    code: sessionCode(s.number),
    title: s.title,
    kind: s.kind,
    /** Início estimado (ou exato, se apertou "Iniciar treino") e fim. */
    start: sessionWindow(s).start.toISOString(),
    end: s.date.toISOString(),
    stravaActivityId: s.stravaActivityId,
    method: s.stravaLinkMethod,
  }))
}

export type SessionLinkRow = Awaited<ReturnType<typeof recentSessionLinks>>[number]
