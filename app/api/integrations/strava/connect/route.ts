import { cookies } from "next/headers"
import { NextResponse } from "next/server"

import { handle } from "@/lib/api"
import { requireUserId } from "@/lib/services/session"
import { stravaAuthorizeUrl, stravaConfigured } from "@/lib/services/strava"
import { newState, STATE_COOKIE, STATE_MAX_AGE } from "@/lib/services/strava-oauth-state"

/**
 * GET /api/integrations/strava/connect: começa a conexão opcional com o
 * Strava (botão na tela Atleta). Só para quem está logado.
 */
export const GET = handle(async (request: Request) => {
  await requireUserId()
  const atleta = new URL("/atleta", request.url)
  if (!stravaConfigured()) {
    atleta.searchParams.set("strava", "nao_configurado")
    return NextResponse.redirect(atleta)
  }

  const state = newState()
  const jar = await cookies()
  jar.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/integrations/strava",
    maxAge: STATE_MAX_AGE,
  })

  const redirectUri = new URL("/api/integrations/strava/callback", request.url).toString()
  return NextResponse.redirect(stravaAuthorizeUrl({ redirectUri, state }))
})
