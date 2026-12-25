"use client"

import { usePathname } from "next/navigation"

/**
 * Telas que ocupam a página inteira e têm o próprio topo: a entrada (sem login
 * ou antes das boas-vindas), a apresentação do app e o resumo semanal.
 */
const bare = new Set(["/entrar", "/cadastro", "/boas-vindas", "/conheca", "/atleta/semanas/resumo"])

/** Mostra o app com menu (`shell`) ou só a página. */
export function ShellSwitch({ shell, children }: { shell: React.ReactNode; children: React.ReactNode }) {
  return bare.has(usePathname()) ? children : shell
}
