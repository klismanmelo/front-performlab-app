import { type NextRequest } from "next/server"

import { handle, readJson } from "@/lib/api"
import {
  addMobilityEntry,
  MobilityLimitError,
  mobilityEntrySchema,
  removeMobilityEntry,
} from "@/lib/services/active-recovery"
import { requireSyncDevice } from "@/lib/services/sync-devices"

/*
 * Recuperação ativa pelo app do iPhone, com o token do aparelho. Cada registro
 * tem um `id` gerado no iPhone: reenviar o mesmo não duplica.
 */

/** POST /api/mobile/active-recovery { id, min, kind } → registra minutos hoje. */
export const POST = handle(async (request: NextRequest) => {
  const auth = await requireSyncDevice(request)
  if (!auth.ok) return auth.response
  const body = await readJson(request, mobilityEntrySchema)
  if (!body.ok) return body.response
  try {
    return Response.json(await addMobilityEntry(body.data, auth.device.userId), { status: 201 })
  } catch (error) {
    if (error instanceof MobilityLimitError) return Response.json({ error: error.message }, { status: 422 })
    throw error
  }
})

/** DELETE /api/mobile/active-recovery?id=… → desfaz um registro de hoje. */
export const DELETE = handle(async (request: NextRequest) => {
  const auth = await requireSyncDevice(request)
  if (!auth.ok) return auth.response
  const id = request.nextUrl.searchParams.get("id")
  if (!id) return Response.json({ error: "Informe o id" }, { status: 400 })
  return Response.json(await removeMobilityEntry(id, auth.device.userId))
})
