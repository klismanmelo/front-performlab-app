import { z } from "zod"

import { handle, readJson } from "@/lib/api"
import { athleteUpdateSchema, completeOnboarding } from "@/lib/services/athlete"

const onboardingSchema = z.object({ profile: athleteUpdateSchema.nullable() })

/**
 * POST /api/onboarding: conclui a tela de boas-vindas. `profile: null` pula o
 * perfil (dá para preencher depois na tela Atleta); os treinos padrão são
 * criados nos dois casos.
 */
export const POST = handle(async (request: Request) => {
  const body = await readJson(request, onboardingSchema)
  if (!body.ok) return body.response
  await completeOnboarding(body.data.profile)
  return Response.json({ ok: true })
})
