"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { LogOutIcon } from "lucide-react"

import { authClient } from "@/lib/auth-client"
import { cn } from "@/lib/utils"

/** Encerra a sessão e volta para a tela de entrada. */
export function SignOutButton({ className }: { className?: string }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)

  async function signOut() {
    setPending(true)
    await authClient.signOut()
    router.replace("/entrar")
    router.refresh()
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={pending}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground disabled:opacity-50",
        className
      )}
    >
      <LogOutIcon className="size-4" />
      {pending ? "Saindo…" : "Sair"}
    </button>
  )
}
