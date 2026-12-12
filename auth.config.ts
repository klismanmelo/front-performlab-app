import type { NextAuthConfig } from "next-auth"
import Strava from "next-auth/providers/strava"

/**
 * Configuração do Auth.js sem acesso ao banco: o `proxy.ts` usa só esta parte
 * para conferir a sessão. O `auth.ts` acrescenta o callback que grava os
 * tokens do Strava no Postgres.
 *
 * Escopos pedidos ao Strava (separados por vírgula, como o Strava exige):
 * - read: perfil básico do atleta;
 * - activity:read_all: atividades, inclusive as privadas ("Só eu");
 * - activity:write: escrever o código da sessão e as cargas na descrição.
 */
export const STRAVA_SCOPES = "read,activity:read_all,activity:write"

/**
 * O login só é exigido quando o app do Strava está configurado no .env.
 * Sem essas variáveis o app continua abrindo direto, como antes.
 */
export function stravaLoginEnabled() {
  return Boolean(
    process.env.AUTH_SECRET && process.env.AUTH_STRAVA_ID && process.env.AUTH_STRAVA_SECRET
  )
}

export const authConfig = {
  providers: [
    Strava({
      authorization: {
        params: { scope: STRAVA_SCOPES, approval_prompt: "auto" },
      },
    }),
  ],
  pages: { signIn: "/entrar", error: "/entrar" },
  // Sem adapter: a sessão fica num cookie JWT. Os tokens do Strava não vão
  // para o cookie; ficam no banco (tabela strava_tokens).
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  trustHost: true,
  callbacks: {
    jwt({ token, account }) {
      if (account?.provider === "strava") token.athleteId = account.providerAccountId
      return token
    },
    session({ session, token }) {
      if (typeof token.athleteId === "string") session.athleteId = token.athleteId
      return session
    },
  },
} satisfies NextAuthConfig

declare module "next-auth" {
  interface Session {
    athleteId?: string
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    athleteId?: string
  }
}
