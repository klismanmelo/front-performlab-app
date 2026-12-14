/**
 * Chamadas do navegador para a API (app/api). Os componentes de formulário
 * usam isto para gravar; depois chamam router.refresh() para recarregar a tela.
 */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public issues?: Record<string, string[]>
  ) {
    super(message)
  }
}

export async function api<T = unknown>(
  path: string,
  options: { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown } = {}
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method: options.method ?? (options.body ? "POST" : "GET"),
    headers: options.body ? { "Content-Type": "application/json" } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new ApiError(data?.error ?? "Erro ao falar com o servidor", response.status, data?.issues)
  }
  return data as T
}

/** Primeira mensagem útil de um erro da API, para o toast. */
export function errorMessage(error: unknown) {
  if (error instanceof ApiError && error.issues) {
    const first = Object.entries(error.issues)[0]
    if (first) return `${error.message}: ${first[0]} (${first[1][0]})`
  }
  return error instanceof Error ? error.message : "Erro inesperado"
}
