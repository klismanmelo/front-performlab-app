import { connection, type NextRequest } from "next/server"

import { handle, notFound } from "@/lib/api"
import { getWorkoutSticker } from "@/lib/services/share"

type Context = RouteContext<"/api/sessions/[id]/share">

/** GET: dados do adesivo de compartilhamento de um treino feito. */
export const GET = handle(async (_request: NextRequest, { params }: Context) => {
  await connection()
  const { id } = await params
  const sticker = await getWorkoutSticker(id)
  return sticker ? Response.json(sticker) : notFound("Treino não encontrado")
})
