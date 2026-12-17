import { WatchIcon, ZapIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { originLabels, type HistoryOrigin } from "@/lib/history-origin"
import { cn } from "@/lib/utils"

/**
 * Etiqueta de origem do treino: registrado no app, no app e completado pelo
 * relógio, ou só do Apple Watch. Ícone + texto, nunca só a cor.
 */
export function OriginBadge({ origin, className }: { origin: HistoryOrigin; className?: string }) {
  return (
    <Badge
      variant={origin === "WATCH" ? "secondary" : "outline"}
      className={cn("font-normal", className)}
      title={
        origin === "WATCH"
          ? "Gravado no Apple Watch e importado do Saúde. Não foi registrado no Prime Atleta."
          : origin === "APP_WATCH"
            ? "Registrado no Prime Atleta e completado com os números do Apple Watch."
            : "Registrado no Prime Atleta."
      }
    >
      {origin !== "WATCH" && <ZapIcon data-icon="inline-start" />}
      {origin !== "APP" && <WatchIcon data-icon="inline-start" />}
      {originLabels[origin]}
    </Badge>
  )
}
