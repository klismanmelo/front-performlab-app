import { connection } from "next/server"

import { handle } from "@/lib/api"
import { listTemplates } from "@/lib/services/workouts"

/** GET /api/templates: modelos de treino (Treino A, B, C...). */
export const GET = handle(async () => {
  await connection()
  return Response.json(await listTemplates())
})
