import type { Metadata } from "next"

import { WorkoutLogger } from "@/components/treino/workout-logger"

export const metadata: Metadata = { title: "Registrar treino" }

export default function TreinoPage() {
  return <WorkoutLogger />
}
