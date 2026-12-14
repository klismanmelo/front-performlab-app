import { connection, type NextRequest } from "next/server"
import { z } from "zod"

import { handle } from "@/lib/api"
import { getCurrentAthleteId } from "@/lib/services/athlete"
import { fetchWeather, weatherLocationSchema } from "@/lib/services/weather"

const querySchema = weatherLocationSchema.extend({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  name: z.string().trim().min(1).max(80).nullable().default(null),
  start: z.iso.datetime(),
  end: z.iso.datetime(),
})

/**
 * GET /api/weather?lat=&lon=&source=place&name=&start=&end=: clima previsto ou
 * medido nas horas da sessão (prévia da tela de jogo; o salvo é calculado de novo).
 */
export const GET = handle(async (request: NextRequest) => {
  await connection()
  await getCurrentAthleteId()
  const params = Object.fromEntries(request.nextUrl.searchParams)
  const parsed = querySchema.safeParse({ ...params, name: params.name || null })
  if (!parsed.success) return Response.json({ error: "Dados inválidos" }, { status: 422 })
  const { start, end, ...location } = parsed.data
  const weather = await fetchWeather(location, new Date(start), new Date(end))
  return Response.json({ weather })
})
