"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { LogOutIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { authClient } from "@/lib/auth-client"
import { SidebarButton } from "./sidebar-item"

/** Encerra a sessão e volta para a tela de entrada. */
export function SignOutButton({ variant }: { variant: "sidebar" | "page" }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)

  async function signOut() {
    setPending(true)
    await authClient.signOut()
    router.replace("/entrar")
    router.refresh()
  }

  const label = pending ? "Saindo…" : "Sair"

  if (variant === "page") {
    return (
      <Button variant="outline" onClick={signOut} disabled={pending} className="w-full">
        <LogOutIcon />
        {label}
      </Button>
    )
  }
  return (
    <SidebarButton onClick={signOut} disabled={pending} title="Sair">
      <LogOutIcon className="size-4 shrink-0 sidebar-collapsed:size-5" />
      <span className="sidebar-collapsed:sr-only">{label}</span>
    </SidebarButton>
  )
}
