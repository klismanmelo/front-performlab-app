import type { NextRequest } from "next/server"

import { handle, notFound, readJson } from "@/lib/api"
import { curationStatusSchema, setCurationStatus } from "@/lib/services/curation"

/** POST /api/curadoria/:id/status: aprova, arquiva ou devolve para revisão ({ status }). */
export const POST = handle(async (request: NextRequest, ctx: RouteContext<"/api/curadoria/[id]/status">) => {
  const { id } = await ctx.params
  const body = await readJson(request, curationStatusSchema)
  if (!body.ok) return body.response
  const result = await setCurationStatus(id, body.data.status)
  return result ? Response.json(result) : notFound("Exercício não encontrado")
})
