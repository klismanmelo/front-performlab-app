import { handle, readJson } from "@/lib/api"
import { healthExportSchema, importHealthExport } from "@/lib/services/apple-health"

/**
 * POST /api/apple-health/upload: importação manual pela tela Atleta. O corpo
 * é o próprio arquivo JSON exportado pelo Health Auto Export no iPhone.
 *
 * Diferente de /api/health/import (automação, protegida por token), esta rota
 * fica atrás do login, como o resto do app, e grava na conta de quem enviou.
 */
export const POST = handle(async (request: Request) => {
  const body = await readJson(request, healthExportSchema)
  if (!body.ok) return body.response
  const result = await importHealthExport(body.data)
  if (!result.days && !result.workouts) {
    return Response.json(
      { error: "O arquivo não tem sono, VFC, FC de repouso, VO2máx, peso, água nem treinos", ignored: result.ignored },
      { status: 422 }
    )
  }
  return Response.json(result)
})
