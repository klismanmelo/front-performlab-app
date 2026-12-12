import { connection, type NextRequest } from "next/server"

import { handle, readJson } from "@/lib/api"
import { autoLinkSession, type LinkResult } from "@/lib/services/strava"
import { listSessions, logSession, sessionLogSchema } from "@/lib/services/workouts"

const statuses = ["PLANNED", "COMPLETED", "SKIPPED"] as const

/** GET /api/sessions?status=COMPLETED&limit=20: sessões com exercícios e séries. */
export const GET = handle(async (request: NextRequest) => {
  await connection()
  const params = request.nextUrl.searchParams
  const status = statuses.find((s) => s === params.get("status"))
  const limit = Math.min(Number(params.get("limit")) || 20, 100)
  return Response.json(await listSessions({ status, limit }))
})

/** POST /api/sessions: registra um treino feito. */
export const POST = handle(async (request: NextRequest) => {
  const body = await readJson(request, sessionLogSchema)
  if (!body.ok) return body.response
  const session = await logSession(body.data)
  // Tenta já ligar à atividade do Strava. Se o Watch ainda não mandou a
  // atividade, a varredura da tela Atleta faz isso depois.
  let strava: LinkResult | null = null
  if (!body.data.stravaActivityId) {
    strava = await autoLinkSession(session.id).catch((error) => {
      console.warn("[strava] vínculo automático falhou", error)
      return null
    })
  }
  return Response.json({ id: session.id, strava }, { status: 201 })
})
