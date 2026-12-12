"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "@/components/ui/toast"
import { api, errorMessage } from "@/lib/api-client"
import { formatNumber, formatSleep, parseDecimal, parseSleep } from "@/lib/format"

const fields = [
  { id: "weightKg", label: "Peso em jejum (kg)", placeholder: "78,4", inputMode: "decimal" },
  { id: "sleep", label: "Horas de sono", placeholder: "7h20", inputMode: "text" },
  { id: "sleepQuality", label: "Qualidade do sono (1–5)", placeholder: "4", inputMode: "numeric" },
  { id: "soreness", label: "Dor muscular (0–10)", placeholder: "2", inputMode: "numeric" },
  { id: "energy", label: "Disposição (1–5)", placeholder: "4", inputMode: "numeric" },
  { id: "proteinGrams", label: "Proteína ontem (g)", placeholder: "160", inputMode: "numeric" },
  { id: "hrvMs", label: "HRV (ms, opcional)", placeholder: "58", inputMode: "numeric" },
  { id: "restingHr", label: "FC repouso (opcional)", placeholder: "54", inputMode: "numeric" },
] as const

type FieldId = (typeof fields)[number]["id"]

export type CheckInValues = {
  weightKg: number | null
  sleepMinutes: number | null
  sleepQuality: number | null
  soreness: number | null
  energy: number | null
  proteinGrams: number | null
  hrvMs: number | null
  restingHr: number | null
}

const toText = (v: number | null) => (v === null ? "" : formatNumber(v, 1))

export function CheckInForm({ today }: { today: CheckInValues | null }) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [values, setValues] = useState<Record<FieldId, string>>({
    weightKg: toText(today?.weightKg ?? null),
    sleep: today?.sleepMinutes != null ? formatSleep(today.sleepMinutes) : "",
    sleepQuality: toText(today?.sleepQuality ?? null),
    soreness: toText(today?.soreness ?? null),
    energy: toText(today?.energy ?? null),
    proteinGrams: toText(today?.proteinGrams ?? null),
    hrvMs: toText(today?.hrvMs ?? null),
    restingHr: toText(today?.restingHr ?? null),
  })

  const int = (v: string) => {
    const n = parseDecimal(v)
    return n === null ? null : Math.round(n)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await api("/check-ins", {
        body: {
          weightKg: parseDecimal(values.weightKg),
          sleepMinutes: parseSleep(values.sleep),
          sleepQuality: int(values.sleepQuality),
          soreness: int(values.soreness),
          energy: int(values.energy),
          proteinGrams: int(values.proteinGrams),
          hrvMs: int(values.hrvMs),
          restingHr: int(values.restingHr),
        },
      })
      toast.add({ title: "Check-in salvo", description: "A prontidão do Painel foi atualizada.", type: "success" })
      router.refresh()
    } catch (error) {
      toast.add({ title: "Não foi possível salvar", description: errorMessage(error), type: "error" })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit}>
      <div className="grid grid-cols-2 gap-3">
        {fields.map((f) => (
          <div key={f.id} className="flex flex-col gap-2">
            <Label htmlFor={`ci-${f.id}`} className="text-xs font-normal text-muted-foreground">
              {f.label}
            </Label>
            <Input
              id={`ci-${f.id}`}
              placeholder={f.placeholder}
              inputMode={f.inputMode}
              value={values[f.id]}
              onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))}
              className="h-11"
            />
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {today ? "Você já fez o check-in hoje: salvar de novo atualiza." : "Um check-in por dia."} HRV e FC de
        repouso podem ser copiados do Apple Watch.
      </p>
      <Button type="submit" size="lg" className="h-12 text-base font-semibold" disabled={saving}>
        {saving ? "Salvando…" : today ? "Atualizar check-in" : "Salvar check-in"}
      </Button>
    </form>
  )
}
