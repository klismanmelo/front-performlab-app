import { type NextRequest } from "next/server"

import { handle, readJson } from "@/lib/api"
import { IntervalLogError, intervalLogSchema, logIntervalSession } from "@/lib/services/intervals"
import { requireSyncDevice } from "@/lib/services/sync-devices"

/*
 * Treino intervalado feito com o timer do app do iPhone. O app guarda o treino
 * numa fila enquanto está sem internet e envia depois, junto com o Apple
 * Health, então:
 * - cada treino tem um `id` gerado no iPhone: reenviar o mesmo não duplica;
 * - `startedAt`/`endedAt` são os horários reais do timer, e o treino cai
 *   nesse dia, mesmo chegando depois. O treino do Watch do mesmo horário se
 *   liga a ele sozinho.
 */

/** POST /api/mobile/intervals { id, protocol, startedAt, endedAt, work, rounds, rpe, … } */
export const POST = handle(async (request: NextRequest) => {
  const auth = await requireSyncDevice(request)
  if (!auth.ok) return auth.response
  const body = await readJson(request, intervalLogSchema)
  if (!body.ok) return body.response
  if (!body.data.id) return Response.json({ error: "Informe o id do treino" }, { status: 422 })
  try {
    const saved = await logIntervalSession(body.data, auth.device.userId)
    return Response.json(saved, { status: saved.duplicate ? 200 : 201 })
  } catch (error) {
    if (error instanceof IntervalLogError) return Response.json({ error: error.message }, { status: 422 })
    throw error
  }
})
