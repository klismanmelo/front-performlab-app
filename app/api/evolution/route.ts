import { connection } from "next/server"

import { handle } from "@/lib/api"
import { getEvolution } from "@/lib/services/evolution"

/** GET /api/evolution: séries de força, recordes, medidas e frequência. */
export const GET = handle(async () => {
  await connection()
  return Response.json(await getEvolution())
})
