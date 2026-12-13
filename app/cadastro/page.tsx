import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { connection } from "next/server"
import { redirect } from "next/navigation"

import { AuthForm } from "@/components/auth/auth-form"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { signupEnabled } from "@/lib/auth"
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
  if (!signupEnabled()) {
    return (
      <div className="flex flex-col gap-4">
        <p className="rounded-lg bg-muted/60 p-3 text-sm">
          O cadastro de novas contas ainda está fechado. Se você já tem conta, é só entrar.
        </p>
        <Link href="/entrar" className="text-center text-sm font-medium underline-offset-4 hover:underline">
          Ir para a entrada
        </Link>
      </div>
    )
  }
  return <AuthForm mode="cadastro" />
}
