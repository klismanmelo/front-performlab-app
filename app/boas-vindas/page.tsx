import { Suspense } from "react"
import type { Metadata } from "next"
import { connection } from "next/server"
import { redirect } from "next/navigation"

import { OnboardingForm } from "@/components/atleta/onboarding-form"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { getSession, isOnboarded } from "@/lib/services/session"

export const metadata: Metadata = { title: "Boas-vindas" }

/**
 * Primeira tela de uma conta nova: perfil do atleta e criação dos treinos
 * A/B/C padrão. Quem já passou por aqui vai direto para o Painel.
 */
export default function BoasVindasPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 pt-6 md:pt-16">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl font-bold">Boas-vindas ao Prime Atleta</CardTitle>
          <CardDescription>
            Conte um pouco sobre você. Esses dados ajustam as zonas de frequência cardíaca e o Painel. Dá para
            pular e preencher depois na tela Atleta. Os treinos A, B e C de exemplo já vão estar prontos para
            você usar ou ajustar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<Skeleton className="h-96" />}>
            <BoasVindas />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  )
}

async function BoasVindas() {
  await connection()
  const session = await getSession()
  if (!session) redirect("/entrar")
  if (await isOnboarded(session.user.id)) redirect("/")
  return <OnboardingForm name={session.user.name} />
}
