import { connection, type NextRequest } from "next/server"

import { handle, readJson } from "@/lib/api"
import { listTemplates, newTemplateSchema, saveTemplate } from "@/lib/services/workouts"

/** GET /api/templates: modelos de treino (Treino A, B, C...). */
export const GET = handle(async () => {
  await connection()
  return Response.json(await listTemplates())
})

/** POST /api/templates: salva um treino montado pelo atleta como modelo. */
export const POST = handle(async (request: NextRequest) => {
  const body = await readJson(request, newTemplateSchema)
  if (!body.ok) return body.response
  return Response.json(await saveTemplate(body.data), { status: 201 })
})
