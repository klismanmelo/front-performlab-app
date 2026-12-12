"use server"

import { signIn, signOut } from "@/auth"
import { stravaLoginEnabled } from "@/auth.config"
import { disconnectStrava as disconnect } from "@/lib/services/strava"

/** Abre o login do Strava e volta para `redirectTo`. */
export async function connectStrava(redirectTo: string = "/atleta") {
  await signIn("strava", { redirectTo: redirectTo.startsWith("/") ? redirectTo : "/" })
}

/** Revoga o acesso no Strava, apaga os tokens e encerra a sessão. */
export async function disconnectStrava() {
  await disconnect()
  if (stravaLoginEnabled()) await signOut({ redirectTo: "/entrar" })
}
