import "server-only"

import { PrismaPg } from "@prisma/adapter-pg"

import { PrismaClient } from "@/generated/prisma/client"

/**
 * Cliente único do Prisma para o servidor.
 *
 * Só `lib/services/*` deve importar este arquivo: as rotas em `app/api` e as
 * páginas chamam os serviços, nunca o Prisma direto. Assim a camada de dados
 * pode virar uma API separada no futuro sem mexer nas telas.
 *
 * Em desenvolvimento o Next recarrega os módulos a cada alteração, então
 * guardamos a instância em `globalThis` para não abrir conexões novas a cada
 * hot reload.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL não definida. Copie .env.example para .env e rode `npm run dev`."
    )
  }
  const adapter = new PrismaPg({ connectionString })
  return new PrismaClient({ adapter })
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma
