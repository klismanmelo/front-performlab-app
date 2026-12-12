"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { PencilIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { api, errorMessage } from "@/lib/api-client"
import { formatNumber, parseDecimal } from "@/lib/format"
import type { AthleteProfile } from "@/lib/services/athlete"

export function ProfileDialog({ profile }: { profile: AthleteProfile }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(() => initial(profile))

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const maxHr = parseDecimal(form.maxHeartRate)
      await api("/athlete", {
        method: "PATCH",
        body: {
          name: form.name,
          birthDate: form.birthDate || null,
          heightCm: parseDecimal(form.heightCm),
          position: form.position.trim() || null,
          dominantFoot: form.dominantFoot || null,
          equipment: form.equipment
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          injuries: form.injuries.trim() || null,
          maxHeartRate: maxHr === null ? null : Math.round(maxHr),
        },
      })
      toast.add({ title: "Perfil atualizado", type: "success" })
      setOpen(false)
      router.refresh()
    } catch (error) {
      toast.add({ title: "Não foi possível salvar", description: errorMessage(error), type: "error" })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setForm(initial(profile))
        setOpen(next)
      }}
    >
      <DialogTrigger render={<Button variant="outline" size="sm" className="h-9" />}>
        <PencilIcon /> Editar perfil
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Editar perfil</DialogTitle>
            <DialogDescription>Esses dados ajustam as zonas de FC e o Painel.</DialogDescription>
          </DialogHeader>

          <Field id="p-name" label="Nome">
            <Input id="p-name" value={form.name} onChange={set("name")} required className="h-11" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field id="p-birth" label="Nascimento">
              <Input id="p-birth" type="date" value={form.birthDate} onChange={set("birthDate")} className="h-11" />
            </Field>
            <Field id="p-height" label="Altura (cm)">
              <Input id="p-height" inputMode="decimal" value={form.heightCm} onChange={set("heightCm")} className="h-11" />
            </Field>
            <Field id="p-position" label="Posição">
              <Input id="p-position" placeholder="Meia" value={form.position} onChange={set("position")} className="h-11" />
            </Field>
            <Field id="p-foot" label="Pé dominante">
              <NativeSelect id="p-foot" value={form.dominantFoot} onChange={set("dominantFoot")} className="w-full [&_select]:h-11">
                <NativeSelectOption value="">—</NativeSelectOption>
                <NativeSelectOption value="RIGHT">Direito</NativeSelectOption>
                <NativeSelectOption value="LEFT">Esquerdo</NativeSelectOption>
                <NativeSelectOption value="BOTH">Ambos</NativeSelectOption>
              </NativeSelect>
            </Field>
          </div>
          <Field id="p-maxhr" label="FC máxima (opcional; senão, 220 − idade)">
            <Input id="p-maxhr" inputMode="numeric" value={form.maxHeartRate} onChange={set("maxHeartRate")} className="h-11" />
          </Field>
          <Field id="p-equipment" label="Equipamentos (separados por vírgula)">
            <Input id="p-equipment" value={form.equipment} onChange={set("equipment")} className="h-11" />
          </Field>
          <Field id="p-injuries" label="Lesões e restrições">
            <Textarea id="p-injuries" value={form.injuries} onChange={set("injuries")} />
          </Field>

          <DialogFooter>
            <Button type="submit" size="lg" className="h-11" disabled={saving}>
              {saving ? "Salvando…" : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function initial(p: AthleteProfile) {
  return {
    name: p.name,
    birthDate: p.birthDate ?? "",
    heightCm: p.heightCm === null ? "" : formatNumber(p.heightCm),
    position: p.position ?? "",
    dominantFoot: p.dominantFoot ?? "",
    maxHeartRate: p.maxHeartRate === null ? "" : String(p.maxHeartRate),
    equipment: p.equipment.join(", "),
    injuries: p.injuries ?? "",
  }
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-xs font-normal text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  )
}
