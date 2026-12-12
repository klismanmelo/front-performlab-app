import { connection } from "next/server"

import { handle } from "@/lib/api"
import { getDashboard } from "@/lib/services/dashboard"

/** GET /api/dashboard: números do Painel. */
export const GET = handle(async () => {
  await connection()
  return Response.json(await getDashboard())
})
