import type { NextRequest } from "next/server"

import { handle, readJson } from "@/lib/api"
import {
  addMobilityEntry,
  MobilityLimitError,
  mobilityEntrySchema,
  removeMobilityEntry,
} from "@/lib/services/active-recovery"

/** POST /api/active-recovery { id, min, kind } → registra minutos de recuperação ativa hoje. */
export const POST = handle(async (request: NextRequest) => {
  const body = await readJson(request, mobilityEntrySchema)
  if (!body.ok) return body.response
  try {
    return Response.json(await addMobilityEntry(body.data), { status: 201 })
  } catch (error) {
    if (error instanceof MobilityLimitError) return Response.json({ error: error.message }, { status: 422 })
    throw error
  }
})

/** DELETE /api/active-recovery?id=… → apaga um registro de hoje (desfazer). */
export const DELETE = handle(async (request: NextRequest) => {
  const id = request.nextUrl.searchParams.get("id")
  if (!id) return Response.json({ error: "Informe o id" }, { status: 400 })
  return Response.json(await removeMobilityEntry(id))
})
