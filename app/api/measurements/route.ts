import { connection } from "next/server"

import { handle, readJson } from "@/lib/api"
import { listMeasurements, measurementSchema, saveMeasurement } from "@/lib/services/measurements"

/** GET /api/measurements: últimas medidas corporais. */
export const GET = handle(async () => {
  await connection()
  return Response.json(await listMeasurements())
})

/** POST /api/measurements: registra (ou corrige) as medidas do dia. */
export const POST = handle(async (request: Request) => {
  const body = await readJson(request, measurementSchema)
  if (!body.ok) return body.response
  return Response.json(await saveMeasurement(body.data), { status: 201 })
})
