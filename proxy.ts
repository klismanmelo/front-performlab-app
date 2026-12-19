import { NextResponse, type NextRequest } from "next/server"
import { getSessionCookie } from "better-auth/cookies"

/**
 * Exige login em todas as telas e rotas da API, menos a apresentação
 * (/conheca), as telas de entrada e cadastro e as rotas do próprio Better Auth.
 *
 * Aqui só conferimos se o cookie de sessão existe, para redirecionar rápido.
 * A validação de verdade acontece no servidor (lib/services/session.ts), em
 * toda página e rota que lê dados.
 */
const publicPages = new Set(["/entrar", "/cadastro", "/conheca"])

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  // As telas de entrada e cadastro sempre abrem: elas mesmas mandam para o
  // Painel quando a sessão é válida. (Se o proxy fizesse isso só pelo cookie,
  // um cookie vencido daria um vaivém entre /entrar e /.)
  if (publicPages.has(pathname) || getSessionCookie(request)) return NextResponse.next()
  if (pathname.startsWith("/api/")) {
    return Response.json({ error: "Entre na sua conta" }, { status: 401 })
  }
  // Quem chega na raiz sem conta vê a apresentação do app.
  if (pathname === "/") return NextResponse.redirect(new URL("/conheca", request.nextUrl))
  const url = new URL("/entrar", request.nextUrl)
  url.searchParams.set("de", pathname + search)
  return NextResponse.redirect(url)
}

// Fora do proxy: rotas do Better Auth, /api/health (verificação do banco) e
// /api/health/import e /api/mobile (app do iPhone, protegidos pelo token do
// aparelho), arquivos do Next
// ícones, manifesto e as imagens da pasta public (logo, ícones, landing).
export const config = {
  matcher: ["/((?!api/auth|api/health|api/mobile/|_next/static|_next/image|favicon\\.ico|icon|apple-icon|manifest|logo/|icons/|landing/|.*\\.(?:png|svg)$).*)"],
}
