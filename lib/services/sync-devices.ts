import { createHash, randomBytes } from "node:crypto"
import { z } from "zod"

import { prisma } from "@/lib/db"
import { requireUserId } from "./session"

/**
 * Aparelhos que enviam o Apple Health sozinhos (app Prime Atleta Sync, pasta
 * ios/). Cada aparelho recebe um token próprio na hora de conectar; o app
 * manda `Authorization: Bearer <token>` para /api/health/import e os dados
 * vão para o atleta dono do aparelho. Só o hash do token fica no banco.
 */

/** Prefixo dos tokens de aparelho, para diferenciar do HEALTH_IMPORT_TOKEN. */
const TOKEN_PREFIX = "pas_"
/** Limite por atleta, para uma conta não acumular aparelhos esquecidos. */
export const MAX_DEVICES = 5

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex")

export const createSyncDeviceSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
})

export class SyncDeviceLimitError extends Error {
  constructor() {
    super(`Você já tem ${MAX_DEVICES} aparelhos conectados. Remova um antes de conectar outro.`)
  }
}

/** Aparelhos do atleta logado, do mais novo para o mais antigo. */
export async function listSyncDevices() {
  const userId = await requireUserId()
  const devices = await prisma.syncDevice.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, lastSyncAt: true, createdAt: true },
  })
  return devices.map((d) => ({
    id: d.id,
    name: d.name,
    lastSyncAt: d.lastSyncAt?.toISOString() ?? null,
    createdAt: d.createdAt.toISOString(),
  }))
}

export type SyncDeviceRow = Awaited<ReturnType<typeof listSyncDevices>>[number]

/**
 * Cria um aparelho para o atleta logado e devolve o token. É a única vez que o
 * token aparece: depois disso só o hash fica guardado.
 */
export async function createSyncDevice(name = "iPhone") {
  const userId = await requireUserId()
  const count = await prisma.syncDevice.count({ where: { userId } })
  if (count >= MAX_DEVICES) throw new SyncDeviceLimitError()
  const token = TOKEN_PREFIX + randomBytes(32).toString("base64url")
  const device = await prisma.syncDevice.create({
    data: { userId, name, tokenHash: hashToken(token) },
    select: { id: true },
  })
  return { id: device.id, token }
}

/** Remove um aparelho do atleta logado: o token dele para de valer na hora. */
export async function removeSyncDevice(id: string) {
  const userId = await requireUserId()
  const { count } = await prisma.syncDevice.deleteMany({ where: { id, userId } })
  return { removed: count > 0 }
}

/** Token do cabeçalho `Authorization: Bearer <token>` (ou vazio). */
export function bearerToken(request: Request) {
  const header = request.headers.get("authorization") ?? ""
  return header.replace(/^Bearer\s+/i, "").trim()
}

/**
 * Aparelho dono de um token, ou null. Tokens sem o prefixo nem chegam ao
 * banco (são o HEALTH_IMPORT_TOKEN ou lixo).
 */
export async function findSyncDevice(token: string) {
  if (!token.startsWith(TOKEN_PREFIX)) return null
  return prisma.syncDevice.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { id: true, userId: true, name: true, user: { select: { name: true } } },
  })
}

/** Marca o último envio do aparelho (aparece na tela Atleta). */
export async function touchSyncDevice(id: string) {
  await prisma.syncDevice.update({ where: { id }, data: { lastSyncAt: new Date() } })
}

/**
 * Para as rotas de leitura do app do iPhone (/api/mobile/...): o aparelho do
 * token, ou a resposta 401 pronta. Só tokens de aparelho valem aqui (o
 * HEALTH_IMPORT_TOKEN do .env serve só para enviar o Saúde).
 */
export async function requireSyncDevice(request: Request) {
  const device = await findSyncDevice(bearerToken(request))
  if (!device) {
    return {
      ok: false as const,
      response: Response.json(
        { error: "Token inválido ou aparelho removido. Conecte o iPhone de novo na tela Atleta." },
        { status: 401 }
      ),
    }
  }
  return { ok: true as const, device }
}
