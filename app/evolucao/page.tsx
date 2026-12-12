import type { Metadata } from "next"

import { EvolutionDashboard } from "@/components/evolucao/evolution-dashboard"

export const metadata: Metadata = { title: "Evolução" }

export default function EvolucaoPage() {
  return <EvolutionDashboard />
}
