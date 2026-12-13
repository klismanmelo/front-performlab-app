import "server-only"

import { betterAuth } from "better-auth"
import { prismaAdapter } from "better-auth/adapters/prisma"
import { nextCookies } from "better-auth/next-js"

import { prisma } from "@/lib/db"

/**
 * Login do PerformLab (Better Auth): e-mail e senha, com a sessão guardada no
 * Postgres (tabela auth_sessions) e o id da sessão num cookie.
 *
 * Login com Google e outros provedores entram depois, em `socialProviders`.
 * O Strava não faz parte do login: é uma conexão opcional na tela Atleta.
 *
 * Exceção à regra de lib/db.ts: o adapter do Better Auth precisa do cliente
 * do Prisma direto.
 */
export const auth = betterAuth({
  appName: "PerformLab",
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    // Cadastro fechado até existir verificação de e-mail. Libere com
    // SIGNUP_ENABLED="true" no .env.
    disableSignUp: !signupEnabled(),
    minPasswordLength: 8,
    autoSignIn: true,
  },
  session: {
    // "session" já é o treino (TrainingSession); a sessão de login é AuthSession.
    modelName: "authSession",
    expiresIn: 60 * 60 * 24 * 30, // 30 dias
    updateAge: 60 * 60 * 24, // renova a validade uma vez por dia de uso
    // Guarda a sessão num cookie assinado por 5 min para não consultar o
    // banco a cada requisição.
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  // Precisa ser o último plugin: grava os cookies quando o login ou o logout
  // acontecem numa Server Action.
  plugins: [nextCookies()],
})

/** Novos cadastros só quando SIGNUP_ENABLED="true". */
export function signupEnabled() {
  return process.env.SIGNUP_ENABLED === "true"
}
