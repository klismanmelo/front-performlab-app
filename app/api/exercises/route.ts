import { connection, type NextRequest } from "next/server"

import { handle, readJson } from "@/lib/api"
import { createExercise, listExercises, newExerciseSchema } from "@/lib/services/workouts"

/** GET /api/exercises: catálogo (padrão + do atleta). */
export const GET = handle(async () => {
  await connection()
  return Response.json(await listExercises())
})

/** POST /api/exercises: cria um exercício do atleta ({ name, tracking? }). */
export const POST = handle(async (request: NextRequest) => {
  const body = await readJson(request, newExerciseSchema)
  if (!body.ok) return body.response
  return Response.json(await createExercise(body.data), { status: 201 })
})
