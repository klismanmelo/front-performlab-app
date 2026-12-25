import { Suspense } from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { EntryLayout } from "@/components/app/entry-layout"
import { AuthForm } from "@/components/auth/auth-form"
import { oauthErrorMessage } from "@/components/auth/oauth-errors"
import { googleEnabled } from "@/lib/auth"
import { getSession } from "@/lib/services/session"

export const metadata: Metadata = { title: "Entrar" }

export default function EntrarPage({ searchParams }: PageProps<"/entrar">) {
  return (
    <EntryLayout
      title="Entrar no Prime Atleta"
      description="Entre com o Google ou com o e-mail e a senha da sua conta."
    >
      <Suspense fallback={<AuthForm mode="entrar" />}>
        <Entrar searchParams={searchParams} />
      </Suspense>
    </EntryLayout>
  )
}

async function Entrar({ searchParams }: Pick<PageProps<"/entrar">, "searchParams">) {
  const params = await searchParams
  // Só caminhos internos, para o ?de= não virar redirecionamento para fora.
  const from = typeof params.de === "string" && params.de.startsWith("/") && !params.de.startsWith("//") ? params.de : "/"
  if (await getSession()) redirect(from)
  const error = typeof params.error === "string" ? params.error : null
  return (
    <AuthForm mode="entrar" redirectTo={from} google={googleEnabled()} initialError={oauthErrorMessage(error)} />
  )
}
