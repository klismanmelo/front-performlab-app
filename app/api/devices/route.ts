import { connection, type NextRequest } from "next/server"

import { handle, readJson } from "@/lib/api"
import {
  createSyncDevice,
  createSyncDeviceSchema,
  listSyncDevices,
  removeSyncDevice,
  SyncDeviceLimitError,
} from "@/lib/services/sync-devices"

/** GET /api/devices → aparelhos conectados (app do iPhone). */
export const GET = handle(async () => {
  await connection()
  return Response.json(await listSyncDevices())
})

/** POST /api/devices { name? } → conecta um aparelho e devolve o token (só desta vez). */
export const POST = handle(async (request: NextRequest) => {
  const body = await readJson(request, createSyncDeviceSchema)
  if (!body.ok) return body.response
  try {
    return Response.json(await createSyncDevice(body.data.name), { status: 201 })
  } catch (error) {
    if (error instanceof SyncDeviceLimitError) return Response.json({ error: error.message }, { status: 422 })
    throw error
  }
})

/** DELETE /api/devices?id=… → remove o aparelho; o token dele para de valer. */
export const DELETE = handle(async (request: NextRequest) => {
  const id = request.nextUrl.searchParams.get("id")
  if (!id) return Response.json({ error: "Informe o id" }, { status: 400 })
  return Response.json(await removeSyncDevice(id))
})
