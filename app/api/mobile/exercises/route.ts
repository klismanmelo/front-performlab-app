import { connection } from "next/server"

import { handle } from "@/lib/api"
import { listExercisesForApp, listSavedWorkoutsForApp } from "@/lib/services/custom-workouts"
import { requireSyncDevice } from "@/lib/services/sync-devices"

/**
 * GET /api/mobile/exercises: a biblioteca de exercícios com os valores da
 * última vez e os treinos prontos do atleta. O app do iPhone guarda tudo para
 * treinar sem internet.
 */
export const GET = handle(async (request: Request) => {
  await connection()
  const auth = await requireSyncDevice(request)
  if (!auth.ok) return auth.response
  const { userId } = auth.device
  const [exercises, workouts] = await Promise.all([listExercisesForApp(userId), listSavedWorkoutsForApp(userId)])
  return Response.json({ exercises, workouts })
})
