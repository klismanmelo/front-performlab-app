import { unstable_rethrow } from "next/navigation"
import { z } from "zod"

import { ForbiddenError, UnauthorizedError } from "@/lib/services/session"

/**
 * Utilitários das rotas em app/api: leitura de JSON validada com zod e
 * respostas de erro num formato único: { error, issues? }.
 */
export async function readJson<T extends z.ZodType>(request: Request, schema: T) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return { ok: false as const, response: Response.json({ error: "JSON inválido" }, { status: 400 }) }
  }
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return {
      ok: false as const,
      response: Response.json(
        { error: "Dados inválidos", issues: z.flattenError(parsed.error).fieldErrors },
        { status: 422 }
      ),
    }
  }
  return { ok: true as const, data: parsed.data as z.infer<T> }
}

export function notFound(message = "Não encontrado") {
  return Response.json({ error: message }, { status: 404 })
}

/** Envolve o handler para devolver 500 com log em vez de quebrar a rota. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      return await fn(...args)
    } catch (error) {
      // Erros internos do Next (ex.: fim do prerender) não são falhas da rota.
      unstable_rethrow(error)
      if (error instanceof UnauthorizedError) {
        return Response.json({ error: error.message }, { status: 401 })
      }
      if (error instanceof ForbiddenError) {
        return Response.json({ error: error.message }, { status: 403 })
      }
      console.error("[api]", error)
      return Response.json({ error: "Erro interno" }, { status: 500 })
    }
  }
}
