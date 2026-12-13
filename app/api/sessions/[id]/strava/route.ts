import { connection, type NextRequest } from "next/server"
import { z } from "zod"

import { handle, notFound, readJson } from "@/lib/api"
import {
  autoLinkSession,
  candidatesForSession,
  linkSession,
  StravaError,
  unlinkSession,
} from "@/lib/services/strava"

type Context = RouteContext<"/api/sessions/[id]/strava">

function stravaErrorResponse(error: unknown) {
  if (error instanceof StravaError) return Response.json({ error: error.message }, { status: error.status })
  throw error
}

/** GET: atividades do Strava próximas da sessão, da mais provável à menos. */
export const GET = handle(async (_request: NextRequest, { params }: Context) => {
  await connection()
  const { id } = await params
  try {
    const candidates = await candidatesForSession(id)
    return candidates ? Response.json(candidates) : notFound("Sessão não encontrada")
  } catch (error) {
    return stravaErrorResponse(error)
  }
})

const linkSchema = z.object({
  /** ID da atividade escolhida; sem ele, tenta o vínculo automático. */
  activityId: z.string().regex(/^\d+$/).optional(),
})

/** POST: vincula (automático ou à atividade escolhida) e escreve a descrição. */
export const POST = handle(async (request: NextRequest, { params }: Context) => {
  const { id } = await params
  const body = await readJson(request, linkSchema)
  if (!body.ok) return body.response
  try {
    const result = body.data.activityId
      ? await linkSession(id, body.data.activityId, "MANUAL")
      : await autoLinkSession(id)
    if (!result.linked && result.reason === "not_found") return notFound("Sessão não encontrada")
    if (!result.linked && result.reason === "already_linked" && body.data.activityId) {
      return Response.json({ error: "Essa atividade já está ligada a outra sessão" }, { status: 409 })
    }
    return Response.json(result)
  } catch (error) {
    return stravaErrorResponse(error)
  }
})

/** DELETE: desfaz o vínculo e tira o bloco do Prime Atleta da descrição. */
export const DELETE = handle(async (_request: NextRequest, { params }: Context) => {
  const { id } = await params
  return (await unlinkSession(id)) ? Response.json({ ok: true }) : notFound("Sessão não encontrada")
})
