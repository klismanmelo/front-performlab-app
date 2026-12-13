"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { formatNumber, parseDecimal } from "@/lib/format"
import type { AthleteProfile } from "@/lib/services/athlete"

/** Campos do perfil do atleta, usados em "Editar perfil" e nas boas-vindas. */
export type ProfileForm = ReturnType<typeof initialProfileForm>

export function initialProfileForm(p: Pick<AthleteProfile, "name" | "birthDate" | "heightCm" | "position" | "dominantFoot" | "maxHeartRate" | "equipment" | "injuries">) {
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

/** Corpo para PATCH /api/athlete (o formato do athleteUpdateSchema). */
export function profilePayload(form: ProfileForm) {
  const maxHr = parseDecimal(form.maxHeartRate)
  return {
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
  }
}

export function ProfileFields({
  form,
  onChange,
}: {
  form: ProfileForm
  onChange: (key: keyof ProfileForm, value: string) => void
}) {
  const set =
    (key: keyof ProfileForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      onChange(key, e.target.value)

  return (
    <>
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
    </>
  )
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
