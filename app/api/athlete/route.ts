import { connection } from "next/server"

import { handle, readJson } from "@/lib/api"
import { athleteUpdateSchema, getAthleteProfile, updateAthlete } from "@/lib/services/athlete"

/** GET /api/athlete: perfil do atleta com zonas de FC. */
export const GET = handle(async () => {
  await connection()
  return Response.json(await getAthleteProfile())
})

/** PATCH /api/athlete: atualiza o perfil. */
export const PATCH = handle(async (request: Request) => {
  const body = await readJson(request, athleteUpdateSchema)
  if (!body.ok) return body.response
  await updateAthlete(body.data)
  return Response.json(await getAthleteProfile())
})
