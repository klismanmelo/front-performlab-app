import { Suspense } from "react"
import type { Metadata } from "next"
import { connection } from "next/server"
import { redirect } from "next/navigation"

import { AuthForm } from "@/components/auth/auth-form"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { googleEnabled, signupEnabled } from "@/lib/auth"
import { getSession } from "@/lib/services/session"

export const metadata: Metadata = { title: "Criar conta" }

export default function CadastroPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 pt-6 md:pt-16">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl font-bold">Criar conta</CardTitle>
          <CardDescription>
            Com a conta você registra treinos, check-ins e os dados do Apple Saúde. O Strava é opcional e pode
            ser conectado depois, na tela Atleta.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<Skeleton className="h-72" />}>
            <Cadastro />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  )
}

async function Cadastro() {
  await connection()
  if (await getSession()) redirect("/")
  return <AuthForm mode="cadastro" google={googleEnabled()} passwordSignUp={signupEnabled()} />
}
