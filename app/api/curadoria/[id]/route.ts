import type { NextRequest } from "next/server"

import { handle, notFound, readJson } from "@/lib/api"
import { curationUpdateSchema, updateForCuration } from "@/lib/services/curation"

/** PUT /api/curadoria/:id: salva os campos de um exercício do catálogo oficial (ADMIN e CURATOR). */
export const PUT = handle(async (request: NextRequest, ctx: RouteContext<"/api/curadoria/[id]">) => {
  const { id } = await ctx.params
  const body = await readJson(request, curationUpdateSchema)
  if (!body.ok) return body.response
  const result = await updateForCuration(id, body.data)
  return result ? Response.json(result) : notFound("Exercício não encontrado")
})
