"use client"

import { useEffect, useRef } from "react"
import { useRouter } from "next/navigation"

import type { ClientWater } from "@/lib/water"
import { hydrateWater, onWaterSettled, useWater } from "@/lib/water-store"
import { WaterLogger, WaterProgress } from "./water-logger"

/**
 * Parte "ao vivo" do card de água do Painel. Começa com os dados do servidor
 * e, depois que os toques terminam de salvar, recarrega o Painel para o
 * "Esta semana" e o gráfico de 7 dias acompanharem.
 */
export function WaterToday({ initial }: { initial: ClientWater }) {
  const router = useRouter()
  const water = useWater()
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    hydrateWater(initial)
  }, [initial])

  useEffect(() => {
    const off = onWaterSettled(() => {
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => router.refresh(), 1500)
    })
    return () => {
      off()
      if (timer.current) clearTimeout(timer.current)
    }
  }, [router])

  // Antes do primeiro efeito, mostra o que veio do servidor.
  const shown = water.status === "ready" ? water : { ...initial, status: "ready" as const }
  return (
    <div className="flex flex-col gap-4">
      <WaterProgress water={shown} />
      <WaterLogger />
    </div>
  )
}
