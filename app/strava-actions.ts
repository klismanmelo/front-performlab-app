"use server"

import { refresh } from "next/cache"

import { disconnectStrava as disconnect } from "@/lib/services/strava"

/**
 * Revoga o acesso no Strava e apaga os tokens. O login no Prime Atleta continua:
 * o Strava é uma conexão opcional, separada da conta.
 */
export async function disconnectStrava() {
  await disconnect()
  refresh()
}
