import "server-only"

import { randomBytes, timingSafeEqual } from "node:crypto"

/**
 * `state` do OAuth do Strava: um valor aleatório que vai para o Strava e fica
 * num cookie httpOnly do navegador. No retorno os dois precisam bater, então
 * só quem começou a conexão neste navegador consegue terminá-la.
 */
export const STATE_COOKIE = "primeatleta.strava_state"
export const STATE_MAX_AGE = 10 * 60 // 10 min para concluir a autorização

export function newState() {
  return randomBytes(24).toString("base64url")
}

export function sameState(fromCookie: string | undefined, fromQuery: string | null) {
  if (!fromCookie || !fromQuery) return false
  const a = Buffer.from(fromCookie)
  const b = Buffer.from(fromQuery)
  return a.length === b.length && timingSafeEqual(a, b)
}
