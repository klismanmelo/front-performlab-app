import "server-only"

import { betterAuth } from "better-auth"
import { prismaAdapter } from "better-auth/adapters/prisma"
import { nextCookies } from "better-auth/next-js"

import { prisma } from "@/lib/db"

/**
 * Login do Prime Atleta (Better Auth): Google e e-mail e senha, com a sessão
 * guardada no Postgres (tabela auth_sessions) e o id da sessão num cookie.
 *
 * Google: entrar com uma conta Google cria a conta no Prime Atleta (o Google já
 * confirma o e-mail). Se já existe uma conta com o mesmo e-mail e ele está
 * verificado (como a do dono, criada pelo `auth:owner`), o Google é ligado a
 * ela. Outros provedores entram depois, em `socialProviders`.
 * O Strava não faz parte do login: é uma conexão opcional na tela Atleta.
 *
 * Exceção à regra de lib/db.ts: o adapter do Better Auth precisa do cliente
 * do Prisma direto.
 */
export const auth = betterAuth({
  appName: "Prime Atleta",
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
  socialProviders: googleEnabled()
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID!,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
          // Sempre mostra a escolha de conta, para quem usa mais de uma.
          prompt: "select_account",
        },
      }
    : {},
  session: {
    // "session" já é o treino (TrainingSession); a sessão de login é AuthSession.
    modelName: "authSession",
    expiresIn: 60 * 60 * 24 * 30, // 30 dias
    updateAge: 60 * 60 * 24, // renova a validade uma vez por dia de uso
    // Guarda a sessão num cookie assinado por 5 min para não consultar o
    // banco a cada requisição.
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  // Erros do login social sem destino próprio (ex.: state vencido) voltam
  // para a tela de entrada, que mostra a mensagem (?error=...).
  onAPIError: { errorURL: "/entrar" },
  // Precisa ser o último plugin: grava os cookies quando o login ou o logout
  // acontecem numa Server Action.
  plugins: [nextCookies()],
})

/** Login com Google só quando o app do Google está configurado no .env. */
export function googleEnabled() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)
}

/** Novos cadastros por e-mail e senha só quando SIGNUP_ENABLED="true". */
export function signupEnabled() {
  return process.env.SIGNUP_ENABLED === "true"
}
