import "server-only"

import { cache } from "react"
import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

/** Lançado quando um serviço é chamado sem usuário logado. `handle()` responde 401. */
export class UnauthorizedError extends Error {
  constructor() {
    super("Entre na sua conta")
  }
}

/** Usuário logado sem o papel exigido (ex.: curadoria). `handle()` responde 403. */
export class ForbiddenError extends Error {
  constructor(message = "Acesso não permitido") {
    super(message)
  }
}

/**
 * Sessão de login da requisição atual (ou null). Fica em cache durante a
 * requisição, então vários serviços podem chamar sem repetir a consulta.
 */
export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }))

/**
 * Id do usuário logado. É a checagem de verdade: o proxy.ts só olha se o
 * cookie existe, aqui a sessão é validada.
 */
export async function requireUserId() {
  const session = await getSession()
  if (!session) throw new UnauthorizedError()
  return session.user.id
}

/**
 * Para as páginas: sem sessão válida, manda para a tela de entrada. Conta nova
 * que ainda não passou pelas boas-vindas vai para /boas-vindas.
 */
export async function requirePageSession(from?: string) {
  const session = await getSession()
  if (!session) redirect(from && from !== "/" ? `/entrar?de=${encodeURIComponent(from)}` : "/entrar")
  if (!(await isOnboarded(session.user.id))) redirect("/boas-vindas")
  return session
}

/** Se o atleta já passou pela tela de boas-vindas. */
export async function isOnboarded(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { onboardedAt: true } })
  return Boolean(user?.onboardedAt)
}
