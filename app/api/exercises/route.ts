import { connection } from "next/server"

import { handle } from "@/lib/api"
import { listExercises } from "@/lib/services/workouts"

/** GET /api/exercises: catálogo (padrão + do atleta). */
export const GET = handle(async () => {
  await connection()
  return Response.json(await listExercises())
})
