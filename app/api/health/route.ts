import { connection } from "next/server"

import { checkDatabase } from "@/lib/services/health"

/** GET /api/health: verifica se o app está conectado ao banco. */
export async function GET() {
  await connection()
  try {
    return Response.json(await checkDatabase())
  } catch (error) {
    console.error("[health] falha ao consultar o banco", error)
    return Response.json(
      { ok: false, error: "Banco de dados indisponível" },
      { status: 503 }
    )
  }
}
