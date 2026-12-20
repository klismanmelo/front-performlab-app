import { type NextRequest } from "next/server"

import { handle, readJson } from "@/lib/api"
import { getCurrentAthleteId } from "@/lib/services/athlete"
import { IntervalLogError, intervalLogSchema, logIntervalSession } from "@/lib/services/intervals"

/** POST /api/intervals: treino intervalado feito com o timer do site. */
export const POST = handle(async (request: NextRequest) => {
  const body = await readJson(request, intervalLogSchema)
  if (!body.ok) return body.response
  try {
    const saved = await logIntervalSession(body.data, await getCurrentAthleteId())
    return Response.json(saved, { status: saved.duplicate ? 200 : 201 })
  } catch (error) {
    if (error instanceof IntervalLogError) return Response.json({ error: error.message }, { status: 422 })
    throw error
  }
})
