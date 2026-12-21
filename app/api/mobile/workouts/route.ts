import { type NextRequest } from "next/server"

import { handle, readJson } from "@/lib/api"
import { CustomWorkoutError, customWorkoutSchema, logCustomWorkout } from "@/lib/services/custom-workouts"
import { requireSyncDevice } from "@/lib/services/sync-devices"

/**
 * POST /api/mobile/workouts: treino personalizado feito no app do iPhone. O app
 * guarda o treino numa fila enquanto está sem internet, então cada um tem um
 * `id` gerado no iPhone: reenviar o mesmo não duplica.
 */
export const POST = handle(async (request: NextRequest) => {
  const auth = await requireSyncDevice(request)
  if (!auth.ok) return auth.response
  const body = await readJson(request, customWorkoutSchema)
  if (!body.ok) return body.response
  try {
    const saved = await logCustomWorkout(body.data, auth.device.userId)
    return Response.json(saved, { status: saved.duplicate ? 200 : 201 })
  } catch (error) {
    if (error instanceof CustomWorkoutError) return Response.json({ error: error.message }, { status: 422 })
    throw error
  }
})
