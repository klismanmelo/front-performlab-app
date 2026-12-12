import { connection } from "next/server"

import { handle } from "@/lib/api"
import { autoLinkRecentSessions, disconnectStrava, getStravaStatus, StravaError } from "@/lib/services/strava"

/** GET /api/strava: situação da conexão (conectado, escopos). */
export const GET = handle(async () => {
  await connection()
  return Response.json(await getStravaStatus())
})

/** POST /api/strava: vincula as sessões sem vínculo dos últimos 3 dias. */
export const POST = handle(async () => {
  try {
    return Response.json(await autoLinkRecentSessions(3))
  } catch (error) {
    if (error instanceof StravaError) return Response.json({ error: error.message }, { status: error.status })
    throw error
  }
})

/** DELETE /api/strava: desconecta (revoga o acesso e apaga os tokens). */
export const DELETE = handle(async () => {
  await disconnectStrava()
  return Response.json({ ok: true })
})
