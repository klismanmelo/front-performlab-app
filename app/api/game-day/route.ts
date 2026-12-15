import type { NextRequest } from "next/server"

import { handle, readJson } from "@/lib/api"
import { cancelGame, gameMarkSchema, markGame } from "@/lib/services/game-day"

/** POST /api/game-day { day, kickoff, durationMin, type, health } → marca (ou corrige) o jogo. */
export const POST = handle(async (request: NextRequest) => {
  const body = await readJson(request, gameMarkSchema)
  if (!body.ok) return body.response
  return Response.json(await markGame(body.data), { status: 201 })
})

/** DELETE /api/game-day?id=… → desmarca um jogo marcado. */
export const DELETE = handle(async (request: NextRequest) => {
  const id = request.nextUrl.searchParams.get("id")
  if (!id) return Response.json({ error: "Informe o id" }, { status: 400 })
  const removed = await cancelGame(id)
  if (!removed) return Response.json({ error: "Jogo não encontrado" }, { status: 404 })
  return Response.json({ ok: true })
})
