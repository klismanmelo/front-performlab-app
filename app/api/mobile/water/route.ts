import { type NextRequest } from "next/server"

import { handle, readJson } from "@/lib/api"
import {
  addWaterEntry,
  removeWaterEntry,
  WaterDateError,
  WaterLimitError,
  waterEntrySchema,
} from "@/lib/services/water"
import { requireSyncDevice } from "@/lib/services/sync-devices"

/*
 * Água pelo app do iPhone, com o token do aparelho. O app guarda os registros
 * numa fila enquanto está sem internet e envia depois, então:
 * - cada registro tem um `id` gerado no iPhone: reenviar o mesmo não duplica;
 * - `at` é a hora em que o copo foi tomado, e o registro cai nesse dia.
 */

/** POST /api/mobile/water { id, ml, at } → registra um copo. */
export const POST = handle(async (request: NextRequest) => {
  const auth = await requireSyncDevice(request)
  if (!auth.ok) return auth.response
  const body = await readJson(request, waterEntrySchema)
  if (!body.ok) return body.response
  try {
    return Response.json(await addWaterEntry(body.data, auth.device.userId), { status: 201 })
  } catch (error) {
    if (error instanceof WaterLimitError || error instanceof WaterDateError) {
      return Response.json({ error: error.message }, { status: 422 })
    }
    throw error
  }
})

/** DELETE /api/mobile/water?id=…&dia=YYYY-MM-DD → desfaz um registro. */
export const DELETE = handle(async (request: NextRequest) => {
  const auth = await requireSyncDevice(request)
  if (!auth.ok) return auth.response
  const id = request.nextUrl.searchParams.get("id")
  if (!id) return Response.json({ error: "Informe o id" }, { status: 400 })
  const day = request.nextUrl.searchParams.get("dia") ?? undefined
  return Response.json(await removeWaterEntry(id, auth.device.userId, day))
})
