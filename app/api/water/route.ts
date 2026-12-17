import { connection, type NextRequest } from "next/server"

import { handle, readJson } from "@/lib/api"
import {
  addWaterEntry,
  getWaterSummary,
  removeWaterEntry,
  WaterDateError,
  WaterLimitError,
  waterEntrySchema,
} from "@/lib/services/water"

/** GET /api/water → água de hoje (registros, meta e o que veio do Saúde). */
export const GET = handle(async () => {
  await connection()
  return Response.json(await getWaterSummary())
})

/** POST /api/water { id, ml } → registra um copo hoje. */
export const POST = handle(async (request: NextRequest) => {
  const body = await readJson(request, waterEntrySchema)
  if (!body.ok) return body.response
  try {
    return Response.json(await addWaterEntry(body.data), { status: 201 })
  } catch (error) {
    if (error instanceof WaterLimitError || error instanceof WaterDateError) return Response.json({ error: error.message }, { status: 422 })
    throw error
  }
})

/** DELETE /api/water?id=… → apaga um registro de hoje (desfazer). */
export const DELETE = handle(async (request: NextRequest) => {
  const id = request.nextUrl.searchParams.get("id")
  if (!id) return Response.json({ error: "Informe o id" }, { status: 400 })
  return Response.json(await removeWaterEntry(id))
})
