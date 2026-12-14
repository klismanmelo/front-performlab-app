import { connection, type NextRequest } from "next/server"

import { handle } from "@/lib/api"
import { getCurrentAthleteId } from "@/lib/services/athlete"
import { searchPlaces } from "@/lib/services/weather"

/** GET /api/weather/places?q=sao jose: cidades para o local do clima. */
export const GET = handle(async (request: NextRequest) => {
  await connection()
  await getCurrentAthleteId()
  const q = (request.nextUrl.searchParams.get("q") ?? "").slice(0, 80)
  return Response.json({ places: await searchPlaces(q) })
})
