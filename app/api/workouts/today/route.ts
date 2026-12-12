import { connection, type NextRequest } from "next/server"

import { handle } from "@/lib/api"
import { getWorkoutForLogger } from "@/lib/services/workouts"

/** GET /api/workouts/today?templateId=: treino planejado de hoje (ou o modelo pedido). */
export const GET = handle(async (request: NextRequest) => {
  await connection()
  const templateId = request.nextUrl.searchParams.get("templateId") ?? undefined
  return Response.json(await getWorkoutForLogger(templateId))
})
