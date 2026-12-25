import { Suspense } from "react"
import type { Metadata } from "next"
import { connection } from "next/server"
import { redirect } from "next/navigation"

import { EntryLayout } from "@/components/app/entry-layout"
import { OnboardingForm } from "@/components/atleta/onboarding-form"
import { Skeleton } from "@/components/ui/skeleton"
import { getSession, isOnboarded } from "@/lib/services/session"

export const metadata: Metadata = { title: "Boas-vindas" }

/**
 * Primeira tela de uma conta nova: perfil do atleta e criação dos treinos
 * A/B/C padrão. Quem já passou por aqui vai direto para o Painel.
 */
export default function BoasVindasPage() {
  return (
    <EntryLayout
      title="Boas-vindas ao Prime Atleta"
      description="Conte um pouco sobre você. Esses dados ajustam as zonas de frequência cardíaca e o Painel. Dá para pular e preencher depois na tela Atleta. Os treinos A, B e C de exemplo já vão estar prontos para você usar ou ajustar."
    >
      <Suspense fallback={<Skeleton className="h-96" />}>
        <BoasVindas />
      </Suspense>
    </EntryLayout>
  )
}

async function BoasVindas() {
  await connection()
  const session = await getSession()
  if (!session) redirect("/entrar")
  if (await isOnboarded(session.user.id)) redirect("/")
  return <OnboardingForm name={session.user.name} />
}
