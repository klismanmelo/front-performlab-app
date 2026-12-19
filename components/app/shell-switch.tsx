"use client"

import { usePathname } from "next/navigation"

/** Telas sem o menu do app (sem login ou antes das boas-vindas). */
const bare = new Set(["/entrar", "/cadastro", "/boas-vindas"])

/** Mostra o app com menu (`shell`) ou só a página, nas telas de entrada e cadastro. */
export function ShellSwitch({ shell, children }: { shell: React.ReactNode; children: React.ReactNode }) {
  const pathname = usePathname()
  // A apresentação ocupa a tela inteira e tem o próprio topo.
  if (pathname === "/conheca") return children
  if (!bare.has(pathname)) return shell
  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-12 md:px-8">
      {children}
    </main>
  )
}
