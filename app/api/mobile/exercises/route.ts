import { connection } from "next/server"

import { handle } from "@/lib/api"
import { listExercisesForApp } from "@/lib/services/custom-workouts"
import { requireSyncDevice } from "@/lib/services/sync-devices"

/**
 * GET /api/mobile/exercises: a biblioteca de exercícios com os valores da
 * última vez. O app do iPhone guarda a lista para montar treinos sem internet.
 */
export const GET = handle(async (request: Request) => {
  await connection()
  const auth = await requireSyncDevice(request)
  if (!auth.ok) return auth.response
  return Response.json({ exercises: await listExercisesForApp(auth.device.userId) })
})
