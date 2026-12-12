import { prisma } from "@/lib/db"

/** Confirma que o banco responde e informa quantos atletas existem. */
export async function checkDatabase() {
  const started = performance.now()
  await prisma.$queryRaw`SELECT 1`
  const users = await prisma.user.count()
  return {
    ok: true as const,
    latencyMs: Math.round(performance.now() - started),
    users,
  }
}
