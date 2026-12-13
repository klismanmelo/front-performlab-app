import { Suspense } from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AuthForm } from "@/components/auth/auth-form"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { getSession } from "@/lib/services/session"

export const metadata: Metadata = { title: "Entrar" }

export default function EntrarPage({ searchParams }: PageProps<"/entrar">) {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 pt-6 md:pt-16">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl font-bold">Entrar no PerformLab</CardTitle>
          <CardDescription>Use o e-mail e a senha da sua conta.</CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<AuthForm mode="entrar" />}>
            <Entrar searchParams={searchParams} />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  )
}

async function Entrar({ searchParams }: Pick<PageProps<"/entrar">, "searchParams">) {
  const params = await searchParams
  // Só caminhos internos, para o ?de= não virar redirecionamento para fora.
  const from = typeof params.de === "string" && params.de.startsWith("/") && !params.de.startsWith("//") ? params.de : "/"
  if (await getSession()) redirect(from)
  return <AuthForm mode="entrar" redirectTo={from} />
}
