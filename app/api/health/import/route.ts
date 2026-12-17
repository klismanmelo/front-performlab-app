import { handle, readJson } from "@/lib/api"
import { checkImportToken, getImportOwnerId, healthExportSchema, importHealthExport } from "@/lib/services/apple-health"
import { bearerToken, findSyncDevice, touchSyncDevice } from "@/lib/services/sync-devices"

/**
 * POST /api/health/import: recebe sono, VFC, FC de repouso, VO2máx, peso,
 * água e treinos do Apple Health, no formato JSON do Health Auto Export.
 *
 * Quem chama é o iPhone, não o navegador, então a rota fica fora do login
 * (proxy.ts). A proteção é o cabeçalho `Authorization: Bearer <token>`:
 * - token de aparelho (app Prime Atleta Sync, criado na tela Atleta): os
 *   dados vão para o atleta dono do aparelho;
 * - HEALTH_IMPORT_TOKEN do .env (automação do Health Auto Export): os dados
 *   vão para a conta do dono (ADMIN), criada com `npm run auth:owner`.
 */
export const POST = handle(async (request: Request) => {
  const owner = await resolveOwner(request)
  if (!owner.ok) return owner.response

  const body = await readJson(request, healthExportSchema)
  if (!body.ok) return body.response
  const result = await importHealthExport(body.data, owner.userId)
  if (owner.deviceId) await touchSyncDevice(owner.deviceId)
  console.info(
    `[health] ${result.days} dia(s) de ${result.from} a ${result.to} e ${result.workouts} treino(s) importados${
      owner.deviceId ? " pelo app do iPhone" : ""
    }`,
    result.metrics
  )
  return Response.json(result)
})

/**
 * GET /api/health/import: o app do iPhone confere se o token vale antes de
 * enviar. Responde o nome do atleta para o app mostrar "Conectado como ...".
 */
export const GET = handle(async (request: Request) => {
  const device = await findSyncDevice(bearerToken(request))
  if (!device) return Response.json({ error: "Token inválido ou aparelho removido" }, { status: 401 })
  return Response.json({ ok: true, athlete: device.user.name, device: device.name })
})

type Owner = { ok: true; userId: string; deviceId?: string } | { ok: false; response: Response }

async function resolveOwner(request: Request): Promise<Owner> {
  const device = await findSyncDevice(bearerToken(request))
  if (device) return { ok: true, userId: device.userId, deviceId: device.id }

  const token = checkImportToken(request)
  if (token === "disabled") {
    return {
      ok: false,
      response: Response.json(
        { error: "Token inválido. Conecte o aparelho de novo na tela Atleta." },
        { status: 401 }
      ),
    }
  }
  if (token === "denied") return { ok: false, response: Response.json({ error: "Token inválido" }, { status: 401 }) }
  const ownerId = await getImportOwnerId()
  if (!ownerId) {
    return {
      ok: false,
      response: Response.json({ error: "Nenhuma conta dona ainda: rode `npm run auth:owner`" }, { status: 503 }),
    }
  }
  return { ok: true, userId: ownerId }
}
