"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { FileJsonIcon, UploadIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import { dayMonthLabel } from "@/lib/dates"
import type { HealthImportStatus } from "@/lib/services/apple-health"

type ImportResult = {
  days: number
  from: string | null
  to: string | null
  metrics: Record<string, number>
  workouts?: number
}

const METRIC_LABELS: Record<string, string> = {
  sleep_analysis: "sono",
  heart_rate_variability: "VFC",
  resting_heart_rate: "FC de repouso",
  vo2_max: "VO2máx",
  weight_body_mass: "peso",
  dietary_water: "água",
}

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  })

/**
 * Importação manual do Apple Health: o atleta exporta um JSON no Health Auto
 * Export (iPhone), salva em Arquivos e envia aqui. Reenviar o mesmo período
 * não duplica nada.
 */
export function AppleHealthCard({ status }: { status: HealthImportStatus }) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<File[]>([])
  const [sending, setSending] = useState(false)
  const [last, setLast] = useState<ImportResult[] | null>(null)

  async function send() {
    if (!files.length) return
    setSending(true)
    const results: ImportResult[] = []
    try {
      for (const file of files) {
        const response = await fetch("/api/apple-health/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: file,
        })
        const data = await response.json().catch(() => null)
        if (!response.ok) {
          const reason =
            response.status === 400
              ? "não é um JSON válido"
              : data?.error === "Dados inválidos"
                ? "não parece uma exportação do Health Auto Export em JSON"
                : (data?.error ?? "erro ao importar")
          throw new Error(`${file.name}: ${reason}`)
        }
        results.push(data)
      }
      const days = results.reduce((a, r) => a + r.days, 0)
      const workouts = results.reduce((a, r) => a + (r.workouts ?? 0), 0)
      const parts = [
        days ? `${days} ${days === 1 ? "dia" : "dias"}` : null,
        workouts ? `${workouts} ${workouts === 1 ? "treino" : "treinos"}` : null,
      ].filter(Boolean)
      toast.add({ title: `${parts.join(" e ") || "Nada"} importado do Apple Health`, type: "success" })
      setLast(results)
      setFiles([])
      if (input.current) input.current.value = ""
      router.refresh()
    } catch (error) {
      toast.add({ title: "Não foi possível importar", description: error instanceof Error ? error.message : undefined, type: "error" })
      if (results.length) setLast(results)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-lg bg-muted/60 p-3 text-sm">
        {status.days || status.workouts ? (
          <>
            <p className="font-medium">
              {status.days} {status.days === 1 ? "dia" : "dias"} no app
              {status.from && status.to && ` (${dayMonthLabel(status.from)} a ${dayMonthLabel(status.to)})`}
              {" · "}
              {status.nights} {status.nights === 1 ? "noite" : "noites"} com sono
              {status.waterDays > 0 && ` · ${status.waterDays} ${status.waterDays === 1 ? "dia" : "dias"} com água`}
              {status.workouts > 0 && ` · ${status.workouts} ${status.workouts === 1 ? "treino" : "treinos"}`}
            </p>
            {status.lastImportAt && (
              <p className="mt-0.5 text-xs text-muted-foreground">Último envio em {dateTime(status.lastImportAt)}</p>
            )}
          </>
        ) : (
          <p className="text-muted-foreground">Nenhum dado do Apple Health ainda.</p>
        )}
      </div>

      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
        <li>
          No Health Auto Export, toque em <span className="text-foreground">Export</span>, escolha{" "}
          <span className="text-foreground">JSON</span> e marque Sono, Variabilidade da Frequência Cardíaca, Frequência
          Cardíaca em Repouso, VO2 Máx, Peso e Água. Inclua também os{" "}
          <span className="text-foreground">Workouts</span> (treinos do Watch).
        </li>
        <li>
          Deixe <span className="text-foreground">Summarize Data</span> ligado (agrupado por dia) e escolha o período,
          por exemplo os últimos 7 ou 30 dias.
        </li>
        <li>Salve em Arquivos e envie o arquivo aqui. Pode reenviar dias repetidos sem duplicar.</li>
      </ol>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          multiple
          className="sr-only"
          id="apple-health-file"
          onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
        />
        <Button variant="outline" className="h-11 sm:h-10" nativeButton={false} render={<label htmlFor="apple-health-file" />}>
          <FileJsonIcon />
          {files.length ? `${files.length} ${files.length === 1 ? "arquivo" : "arquivos"}` : "Escolher arquivo JSON"}
        </Button>
        <Button className="h-11 sm:h-10" disabled={!files.length || sending} onClick={send}>
          <UploadIcon />
          {sending ? "Importando..." : "Importar"}
        </Button>
        {files.length > 0 && (
          <span className="truncate text-xs text-muted-foreground">{files.map((f) => f.name).join(", ")}</span>
        )}
      </div>

      {last && last.length > 0 && (
        <ul className="flex flex-col gap-1 text-xs text-muted-foreground" aria-label="Resultado da importação">
          {last.map((r, i) => (
            <li key={i}>
              {r.days} {r.days === 1 ? "dia" : "dias"}
              {r.workouts ? ` e ${r.workouts} ${r.workouts === 1 ? "treino" : "treinos"}` : ""}
              {r.from && r.to && ` de ${dayMonthLabel(r.from)} a ${dayMonthLabel(r.to)}`}
              {": "}
              {Object.entries(r.metrics)
                .filter(([, n]) => n > 0)
                .map(([name, n]) => `${METRIC_LABELS[name] ?? name} (${n})`)
                .join(", ") || "nada reconhecido"}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
