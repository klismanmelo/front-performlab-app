import { handle, readJson } from "@/lib/api"
import { setWeatherPlace, weatherLocationSchema } from "@/lib/services/weather"

/** PUT /api/weather/place: guarda o local padrão do clima ({ lat, lon, name, source } ou null). */
export const PUT = handle(async (request: Request) => {
  const body = await readJson(request, weatherLocationSchema.nullable())
  if (!body.ok) return body.response
  await setWeatherPlace(body.data)
  return Response.json({ ok: true })
})
