import { connection } from "next/server"

import { handle } from "@/lib/api"
import { getMobileSummary } from "@/lib/services/mobile"
import { requireSyncDevice } from "@/lib/services/sync-devices"

/**
 * GET /api/mobile/summary: o resumo que o app do iPhone mostra (prontidão e
 * veredito, carga, água de hoje, jogo e últimos treinos). Só leitura.
 * Autenticado pelo token do aparelho (`Authorization: Bearer pas_…`), como
 * /api/health/import; por isso fica fora do login no proxy.ts.
 */
export const GET = handle(async (request: Request) => {
  await connection()
  const auth = await requireSyncDevice(request)
  if (!auth.ok) return auth.response
  return Response.json(await getMobileSummary(auth.device.userId))
})
