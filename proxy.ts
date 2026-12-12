import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server"
import NextAuth from "next-auth"

import { authConfig, stravaLoginEnabled } from "./auth.config"

/**
 * Exige login com o Strava em todas as telas e rotas da API, menos a tela de
 * entrada e as rotas do próprio Auth.js. Usa só a configuração sem banco
 * (auth.config.ts): aqui a sessão é conferida pelo cookie JWT.
 *
 * Enquanto o app do Strava não estiver configurado no .env, deixa tudo passar.
 */
const { auth } = NextAuth(authConfig)

const guarded = auth((request) => {
  const { pathname, search } = request.nextUrl
  const isLogin = pathname === "/entrar"

  if (request.auth) {
    return isLogin ? NextResponse.redirect(new URL("/", request.nextUrl)) : NextResponse.next()
  }
  if (isLogin) return NextResponse.next()
  if (pathname.startsWith("/api/")) {
    return Response.json({ error: "Entre com o Strava" }, { status: 401 })
  }
  const url = new URL("/entrar", request.nextUrl)
  if (pathname !== "/") url.searchParams.set("de", pathname + search)
  return NextResponse.redirect(url)
}) as unknown as (request: NextRequest, event: NextFetchEvent) => Promise<Response | undefined>

export function proxy(request: NextRequest, event: NextFetchEvent) {
  if (!stravaLoginEnabled()) return NextResponse.next()
  return guarded(request, event)
}

export const config = {
  matcher: ["/((?!api/auth|api/health|_next/static|_next/image|favicon\\.ico|icon|apple-icon|manifest).*)"],
}
