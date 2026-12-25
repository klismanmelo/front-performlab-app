import { Suspense } from "react"
import type { Metadata } from "next"
import { connection } from "next/server"
import { redirect } from "next/navigation"

import { EntryLayout } from "@/components/app/entry-layout"
import { AuthForm } from "@/components/auth/auth-form"
import { Skeleton } from "@/components/ui/skeleton"
import { googleEnabled, signupEnabled } from "@/lib/auth"
import { getSession } from "@/lib/services/session"

export const metadata: Metadata = { title: "Criar conta" }

export default function CadastroPage() {
  return (
    <EntryLayout
      title="Criar conta"
      description="Com a conta você registra treinos, check-ins e os dados do Apple Saúde. O Strava é opcional e pode ser conectado depois, na tela Atleta."
    >
      <Suspense fallback={<Skeleton className="h-72" />}>
        <Cadastro />
      </Suspense>
    </EntryLayout>
  )
}

async function Cadastro() {
  await connection()
  if (await getSession()) redirect("/")
  return <AuthForm mode="cadastro" google={googleEnabled()} passwordSignUp={signupEnabled()} />
}
