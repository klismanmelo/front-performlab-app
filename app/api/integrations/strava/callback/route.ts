import { cookies } from "next/headers"
import { NextResponse } from "next/server"

import { handle } from "@/lib/api"
import { requireUserId } from "@/lib/services/session"
import { connectStravaAccount } from "@/lib/services/strava"
import { sameState, STATE_COOKIE } from "@/lib/services/strava-oauth-state"

/**
 * GET /api/integrations/strava/callback: retorno da autorização do Strava.
 * Confere o `state`, troca o código pelos tokens e volta para a tela Atleta
 * com `?strava=conectado` ou o motivo da falha.
 */
export const GET = handle(async (request: Request) => {
  await requireUserId()
  const url = new URL(request.url)
  const jar = await cookies()
  const saved = jar.get(STATE_COOKIE)?.value
  jar.delete({ name: STATE_COOKIE, path: "/api/integrations/strava" })

  const back = (result: string) => {
    const atleta = new URL("/atleta", request.url)
    atleta.searchParams.set("strava", result)
    return NextResponse.redirect(atleta)
  }

  if (!sameState(saved, url.searchParams.get("state"))) return back("expirou")
  // O atleta clicou em "Cancelar" na tela do Strava.
  if (url.searchParams.get("error")) return back("cancelado")
  const code = url.searchParams.get("code")
  if (!code) return back("expirou")

  const result = await connectStravaAccount({ code, grantedScope: url.searchParams.get("scope") ?? "" })
  return back(result.ok ? "conectado" : result.reason)
})
