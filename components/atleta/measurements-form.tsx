"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { CameraIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "@/components/ui/toast"
import { api, errorMessage } from "@/lib/api-client"
import { formatNumber, parseDecimal } from "@/lib/format"

const fields = [
  { id: "armCm", label: "Braço contraído (cm)" },
  { id: "chestCm", label: "Peitoral (cm)" },
  { id: "waistCm", label: "Cintura no umbigo (cm)" },
  { id: "thighCm", label: "Coxa (cm)" },
  { id: "calfCm", label: "Panturrilha (cm)" },
  { id: "bodyFatPct", label: "% gordura (opcional)" },
] as const

type FieldId = (typeof fields)[number]["id"]
export type LastMeasurement = Record<FieldId, number | null> | null

const photos = ["Foto frente", "Foto lado", "Foto costas"]
const empty = Object.fromEntries(fields.map((f) => [f.id, ""])) as Record<FieldId, string>

export function MeasurementsForm({ last }: { last: LastMeasurement }) {
  const router = useRouter()
  const [values, setValues] = useState(empty)
  const [saving, setSaving] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const body = Object.fromEntries(fields.map((f) => [f.id, parseDecimal(values[f.id])]))
    if (Object.values(body).every((v) => v === null)) {
      toast.add({ title: "Preencha ao menos uma medida", type: "error" })
      return
    }
    setSaving(true)
    try {
      await api("/measurements", { body })
      toast.add({ title: "Medidas salvas", description: "Veja a tendência na aba Evolução.", type: "success" })
      setValues(empty)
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
            <Label htmlFor={`m-${f.id}`} className="text-xs font-normal text-muted-foreground">
              {f.label}
            </Label>
            <Input
              id={`m-${f.id}`}
              placeholder={last?.[f.id] != null ? formatNumber(last[f.id]!) : "—"}
              inputMode="decimal"
              value={values[f.id]}
              onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))}
              className="h-11"
            />
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {last ? "Os valores em cinza são da última medição." : "Primeira medição: preencha o que tiver."} O peso vem do
        check-in do dia ou, sem ele, do Apple Health.
      </p>
      <div className="grid grid-cols-3 gap-2">
        {photos.map((label) => (
          <div
            key={label}
            className="flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-muted/40 text-center text-xs text-muted-foreground opacity-60"
          >
            <CameraIcon className="size-5" />
            {label}
            <span className="text-[10px]">em breve</span>
          </div>
        ))}
      </div>
      <Button type="submit" variant="outline" size="lg" className="h-12 text-base" disabled={saving}>
        {saving ? "Salvando…" : "Salvar medidas"}
      </Button>
    </form>
  )
}
