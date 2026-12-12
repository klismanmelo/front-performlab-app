import NextAuth from "next-auth"

import { authConfig, STRAVA_SCOPES } from "@/auth.config"
import { saveStravaLogin } from "@/lib/services/strava"

/**
 * Login com o Strava (Auth.js v5). O app tem um único atleta: o primeiro
 * login prende o app àquele atleta do Strava, e qualquer outra conta é
 * recusada. Para trocar de conta, desconecte na tela Atleta.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ account, profile }) {
      if (account?.provider !== "strava" || !account.access_token || !account.refresh_token) {
        return false
      }
      const athleteId = String(
        (profile as { id_str?: string } | undefined)?.id_str ?? account.providerAccountId
      )
      const result = await saveStravaLogin({
        athleteId,
        accessToken: account.access_token,
        refreshToken: account.refresh_token,
        expiresAt: account.expires_at
          ? new Date(account.expires_at * 1000)
          : new Date(Date.now() + 6 * 60 * 60 * 1000),
        // Desde abril/2026 o Strava devolve os escopos concedidos no token.
        // Se não vier, assumimos os pedidos e o app confere na hora de escrever.
        scope: normalizeScope(account.scope ?? STRAVA_SCOPES),
      })
      if (!result.ok) return `/entrar?error=${result.reason}`
      return true
    },
  },
})

function normalizeScope(scope: string) {
  return scope.split(/[\s,]+/).filter(Boolean).join(",")
}
