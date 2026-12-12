import type { NextRequest } from "next/server"

import { handle, notFound } from "@/lib/api"
import { getExerciseForLogger } from "@/lib/services/workouts"

/** GET /api/exercises/:id: exercício pronto para a tela de registro (com a última vez). */
export const GET = handle(async (_request: NextRequest, ctx: RouteContext<"/api/exercises/[id]">) => {
  const { id } = await ctx.params
  const exercise = await getExerciseForLogger(id)
  return exercise ? Response.json(exercise) : notFound("Exercício não encontrado")
})
