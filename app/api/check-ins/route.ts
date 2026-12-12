import { connection, type NextRequest } from "next/server"

import { handle, readJson } from "@/lib/api"
import { checkInSchema, getCheckIn, listCheckIns, saveCheckIn } from "@/lib/services/check-ins"

/** GET /api/check-ins?date=YYYY-MM-DD → o check-in do dia; sem date → últimos 30. */
export const GET = handle(async (request: NextRequest) => {
  await connection()
  const date = request.nextUrl.searchParams.get("date")
  if (date) return Response.json(await getCheckIn(date))
  return Response.json(await listCheckIns())
})

/** POST /api/check-ins: cria ou atualiza o check-in do dia. */
export const POST = handle(async (request: NextRequest) => {
  const body = await readJson(request, checkInSchema)
  if (!body.ok) return body.response
  return Response.json(await saveCheckIn(body.data), { status: 201 })
})
