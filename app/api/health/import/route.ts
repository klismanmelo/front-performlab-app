import { handle, readJson } from "@/lib/api"
import { checkImportToken, healthExportSchema, importHealthExport } from "@/lib/services/apple-health"

/**
 * POST /api/health/import: recebe a automação "REST API" do Health Auto
 * Export (iPhone) com sono, VFC, FC de repouso, VO2máx e peso do Apple Health.
 *
 * Fica fora do login do Strava (proxy.ts) porque quem chama é o iPhone, não o
 * navegador. A proteção é o token: cabeçalho `Authorization: Bearer <token>`,
 * igual a HEALTH_IMPORT_TOKEN no .env.
 */
export const POST = handle(async (request: Request) => {
  const token = checkImportToken(request)
  if (token === "disabled") {
    return Response.json(
      { error: "Importação desligada: defina HEALTH_IMPORT_TOKEN no .env" },
      { status: 503 }
    )
  }
  if (token === "denied") return Response.json({ error: "Token inválido" }, { status: 401 })

  const body = await readJson(request, healthExportSchema)
  if (!body.ok) return body.response
  const result = await importHealthExport(body.data)
  console.info(
    `[health] ${result.days} dia(s) de ${result.from} a ${result.to} e ${result.workouts} treino(s) importados`,
    result.metrics
  )
  return Response.json(result)
})
