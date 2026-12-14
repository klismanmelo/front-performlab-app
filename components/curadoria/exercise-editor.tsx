"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { PlusIcon, Trash2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { api, errorMessage } from "@/lib/api-client"
import {
  categoryLabels,
  impactLabels,
  lateralityLabels,
  levelLabels,
  mechanicLabels,
  muscleRoleLabels,
  patternLabels,
  regionLabels,
  severityLabels,
  tagGroupLabels,
  trackingLabels,
} from "@/lib/exercises/labels"

type Status = "DRAFT" | "IN_REVIEW" | "APPROVED" | "ARCHIVED"
type MuscleRole = keyof typeof muscleRoleLabels
type Region = keyof typeof regionLabels
type Severity = keyof typeof severityLabels
type TagGroup = keyof typeof tagGroupLabels

export type CurationExercise = {
  id: string
  status: Status
  name: string
  aliases: string[]
  purpose: string | null
  steps: string[]
  cues: string[]
  commonErrors: string[]
  notes: string | null
  category: keyof typeof categoryLabels
  tracking: keyof typeof trackingLabels
  level: keyof typeof levelLabels | null
  movementPattern: keyof typeof patternLabels | null
  mechanic: keyof typeof mechanicLabels | null
  laterality: keyof typeof lateralityLabels | null
  fatigueCost: number | null
  impact: keyof typeof impactLabels | null
  eccentricFocus: boolean
  muscles: { muscleId: string; role: MuscleRole }[]
  equipment: { equipmentId: string; required: boolean }[]
  tags: { tagId: string; weight: number }[]
  cautions: { region: Region; condition: string; severity: Severity; guidance: string | null }[]
}

export type CurationTaxonomy = {
  muscles: { id: string; name: string }[]
  equipment: { id: string; name: string }[]
  tags: { id: string; name: string; group: TagGroup }[]
}

const fatigueLabels = { "1": "1 · muito baixo", "2": "2", "3": "3", "4": "4", "5": "5 · muito alto" }

const toLines = (items: string[]) => items.join("\n")
const fromLines = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
const orNull = (text: string) => (text.trim() ? text.trim() : null)

/** Select de enum opcional ("—" vira null). */
function EnumSelect<K extends string>({
  id,
  label,
  value,
  labels,
  onChange,
  optional = true,
}: {
  id: string
  label: string
  value: K | null
  labels: Record<K, string>
  onChange: (value: K | null) => void
  optional?: boolean
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect
        id={id}
        className="w-full"
        value={value ?? ""}
        onChange={(e) => onChange((e.target.value || null) as K | null)}
      >
        {optional && <NativeSelectOption value="">—</NativeSelectOption>}
        {(Object.keys(labels) as K[]).map((k) => (
          <NativeSelectOption key={k} value={k}>
            {labels[k]}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  )
}

function LinesField({
  id,
  label,
  hint,
  value,
  onChange,
  rows = 4,
}: {
  id: string
  label: string
  hint?: string
  value: string
  onChange: (value: string) => void
  rows?: number
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Textarea id={id} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

export function ExerciseEditor({
  exercise,
  taxonomy,
  nextId,
}: {
  exercise: CurationExercise
  taxonomy: CurationTaxonomy
  nextId: string | null
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    ...exercise,
    aliases: toLines(exercise.aliases),
    purpose: exercise.purpose ?? "",
    steps: toLines(exercise.steps),
    cues: toLines(exercise.cues),
    commonErrors: toLines(exercise.commonErrors),
    notes: exercise.notes ?? "",
    cautions: exercise.cautions.map((c) => ({ ...c, guidance: c.guidance ?? "" })),
  })
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }))

  const tagWeight = new Map(form.tags.map((t) => [t.tagId, t.weight]))
  const tagGroups = (Object.keys(tagGroupLabels) as TagGroup[]).map((group) => ({
    group,
    tags: taxonomy.tags.filter((t) => t.group === group),
  }))
  const equipmentRequired = new Map(form.equipment.map((e) => [e.equipmentId, e.required]))

  function payload() {
    return {
      name: form.name.trim(),
      aliases: fromLines(form.aliases),
      purpose: orNull(form.purpose),
      steps: fromLines(form.steps),
      cues: fromLines(form.cues),
      commonErrors: fromLines(form.commonErrors),
      notes: orNull(form.notes),
      category: form.category,
      tracking: form.tracking,
      level: form.level,
      movementPattern: form.movementPattern,
      mechanic: form.mechanic,
      laterality: form.laterality,
      fatigueCost: form.fatigueCost,
      impact: form.impact,
      eccentricFocus: form.eccentricFocus,
      muscles: form.muscles.filter((m) => m.muscleId),
      equipment: form.equipment,
      tags: form.tags,
      cautions: form.cautions
        .filter((c) => c.condition.trim())
        .map((c) => ({ ...c, condition: c.condition.trim(), guidance: orNull(c.guidance) })),
    }
  }

  async function run(action: "save" | Status) {
    setBusy(true)
    try {
      // Aprovar ou devolver sempre grava antes o que está na tela.
      if (action !== "ARCHIVED") await api(`/curadoria/${exercise.id}`, { method: "PUT", body: payload() })
      if (action !== "save") await api(`/curadoria/${exercise.id}/status`, { body: { status: action } })

      if (action === "APPROVED") {
        toast.add({ title: "Exercício aprovado", description: "Já aparece no catálogo dos atletas.", type: "success" })
        router.push(nextId ? `/curadoria/exercicio?id=${nextId}` : "/curadoria")
        return
      }
      if (action === "ARCHIVED") {
        toast.add({ title: "Exercício arquivado", description: "Saiu do catálogo; treinos antigos continuam iguais." })
        router.push("/curadoria")
        return
      }
      toast.add({ title: action === "save" ? "Alterações salvas" : "Voltou para revisão", type: "success" })
      router.refresh()
    } catch (error) {
      toast.add({ title: "Não foi possível salvar", description: errorMessage(error), type: "error" })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        void run("save")
      }}
    >
      <Card>
        <CardHeader>
          <CardTitle className="font-bold">Descrição</CardTitle>
          <CardDescription>Listas: um item por linha.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="name">Nome</Label>
              <Input id="name" required minLength={2} maxLength={80} value={form.name} onChange={(e) => set("name", e.target.value)} />
            </div>
            <LinesField id="aliases" label="Outros nomes" value={form.aliases} onChange={(v) => set("aliases", v)} rows={2} />
          </div>
          <LinesField id="purpose" label="Para que serve" value={form.purpose} onChange={(v) => set("purpose", v)} rows={3} />
          <LinesField id="steps" label="Execução (passo a passo)" value={form.steps} onChange={(v) => set("steps", v)} rows={5} />
          <div className="grid gap-4 md:grid-cols-2">
            <LinesField id="cues" label="Dicas de execução" value={form.cues} onChange={(v) => set("cues", v)} />
            <LinesField id="errors" label="Erros comuns" value={form.commonErrors} onChange={(v) => set("commonErrors", v)} />
          </div>
          <LinesField id="notes" label="Observações internas" value={form.notes} onChange={(v) => set("notes", v)} rows={2} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-bold">Classificação</CardTitle>
          <CardDescription>Usada pelos filtros e pelo gerador de treinos.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <EnumSelect id="category" label="Categoria" optional={false} value={form.category} labels={categoryLabels} onChange={(v) => v && set("category", v)} />
          <EnumSelect id="tracking" label="Registro" optional={false} value={form.tracking} labels={trackingLabels} onChange={(v) => v && set("tracking", v)} />
          <EnumSelect id="level" label="Nível" value={form.level} labels={levelLabels} onChange={(v) => set("level", v)} />
          <EnumSelect id="pattern" label="Padrão de movimento" value={form.movementPattern} labels={patternLabels} onChange={(v) => set("movementPattern", v)} />
          <EnumSelect id="mechanic" label="Mecânica" value={form.mechanic} labels={mechanicLabels} onChange={(v) => set("mechanic", v)} />
          <EnumSelect id="laterality" label="Lateralidade" value={form.laterality} labels={lateralityLabels} onChange={(v) => set("laterality", v)} />
          <EnumSelect id="impact" label="Impacto" value={form.impact} labels={impactLabels} onChange={(v) => set("impact", v)} />
          <EnumSelect
            id="fatigue"
            label="Custo de fadiga (1 a 5)"
            value={form.fatigueCost ? (String(form.fatigueCost) as keyof typeof fatigueLabels) : null}
            labels={fatigueLabels}
            onChange={(v) => set("fatigueCost", v ? Number(v) : null)}
          />
          <label className="flex items-center gap-2 self-end pb-1.5 text-sm">
            <Checkbox checked={form.eccentricFocus} onCheckedChange={(v) => set("eccentricFocus", v === true)} />
            Ênfase excêntrica
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-bold">Músculos</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {form.muscles.map((m, i) => (
            <div key={i} className="flex gap-2">
              <NativeSelect
                className="flex-1"
                aria-label="Músculo"
                value={m.muscleId}
                onChange={(e) => set("muscles", form.muscles.map((x, j) => (j === i ? { ...x, muscleId: e.target.value } : x)))}
              >
                <NativeSelectOption value="">Escolha…</NativeSelectOption>
                {taxonomy.muscles.map((t) => (
                  <NativeSelectOption key={t.id} value={t.id}>
                    {t.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <NativeSelect
                aria-label="Papel"
                value={m.role}
                onChange={(e) =>
                  set("muscles", form.muscles.map((x, j) => (j === i ? { ...x, role: e.target.value as MuscleRole } : x)))
                }
              >
                {(Object.keys(muscleRoleLabels) as MuscleRole[]).map((r) => (
                  <NativeSelectOption key={r} value={r}>
                    {muscleRoleLabels[r]}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <Button type="button" variant="ghost" size="icon" aria-label="Remover músculo" onClick={() => set("muscles", form.muscles.filter((_, j) => j !== i))}>
                <Trash2Icon />
              </Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => set("muscles", [...form.muscles, { muscleId: "", role: "SECONDARY" }])}>
            <PlusIcon data-icon="inline-start" />
            Músculo
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-bold">Equipamentos</CardTitle>
          <CardDescription>Marque os usados; desmarque “obrigatório” quando houver alternativa.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {taxonomy.equipment.map((eq) => {
            const used = equipmentRequired.has(eq.id)
            return (
              <div key={eq.id} className="flex items-center gap-2 text-sm">
                <label className="flex flex-1 items-center gap-2">
                  <Checkbox
                    checked={used}
                    onCheckedChange={(v) =>
                      set(
                        "equipment",
                        v === true
                          ? [...form.equipment, { equipmentId: eq.id, required: true }]
                          : form.equipment.filter((x) => x.equipmentId !== eq.id)
                      )
                    }
                  />
                  {eq.name}
                </label>
                {used && (
                  <label className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Checkbox
                      checked={equipmentRequired.get(eq.id)}
                      onCheckedChange={(v) =>
                        set("equipment", form.equipment.map((x) => (x.equipmentId === eq.id ? { ...x, required: v === true } : x)))
                      }
                    />
                    obrigatório
                  </label>
                )}
              </div>
            )
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-bold">Tags</CardTitle>
          <CardDescription>O peso (1 a 3) diz o quanto o exercício serve para aquilo.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {tagGroups.map(({ group, tags }) => (
            <fieldset key={group} className="flex flex-col gap-2">
              <legend className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">{tagGroupLabels[group]}</legend>
              <div className="flex flex-wrap gap-2">
                {tags.map((t) => {
                  const weight = tagWeight.get(t.id)
                  return (
                    <div key={t.id} className="flex h-8 items-center gap-2 rounded-lg border px-2 text-sm has-data-checked:border-primary">
                      <label className="flex items-center gap-2">
                        <Checkbox
                          checked={weight !== undefined}
                          onCheckedChange={(v) =>
                            set("tags", v === true ? [...form.tags, { tagId: t.id, weight: 1 }] : form.tags.filter((x) => x.tagId !== t.id))
                          }
                        />
                        {t.name}
                      </label>
                      {weight !== undefined && (
                        <select
                          aria-label={`Peso de ${t.name}`}
                          className="rounded bg-muted px-1 text-xs"
                          value={weight}
                          onChange={(e) =>
                            set("tags", form.tags.map((x) => (x.tagId === t.id ? { ...x, weight: Number(e.target.value) } : x)))
                          }
                        >
                          <option value={1}>1</option>
                          <option value={2}>2</option>
                          <option value={3}>3</option>
                        </select>
                      )}
                    </div>
                  )
                })}
              </div>
            </fieldset>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-bold">Cuidados</CardTitle>
          <CardDescription>Quando evitar, adaptar ou observar, por região do corpo.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {form.cautions.map((c, i) => {
            const update = (patch: Partial<typeof c>) =>
              set("cautions", form.cautions.map((x, j) => (j === i ? { ...x, ...patch } : x)))
            return (
              <div key={i} className="flex flex-col gap-2 rounded-lg border p-3">
                <div className="flex flex-wrap gap-2">
                  <NativeSelect aria-label="Região" value={c.region} onChange={(e) => update({ region: e.target.value as Region })}>
                    {(Object.keys(regionLabels) as Region[]).map((r) => (
                      <NativeSelectOption key={r} value={r}>
                        {regionLabels[r]}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                  <NativeSelect aria-label="Gravidade" value={c.severity} onChange={(e) => update({ severity: e.target.value as Severity })}>
                    {(Object.keys(severityLabels) as Severity[]).map((s) => (
                      <NativeSelectOption key={s} value={s}>
                        {severityLabels[s]}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                  <Input
                    aria-label="Condição"
                    placeholder="Condição (ex.: tendinopatia patelar)"
                    className="min-w-48 flex-1"
                    value={c.condition}
                    onChange={(e) => update({ condition: e.target.value })}
                  />
                  <Button type="button" variant="ghost" size="icon" aria-label="Remover cuidado" onClick={() => set("cautions", form.cautions.filter((_, j) => j !== i))}>
                    <Trash2Icon />
                  </Button>
                </div>
                <Input aria-label="Orientação" placeholder="Orientação (o que fazer)" value={c.guidance} onChange={(e) => update({ guidance: e.target.value })} />
              </div>
            )
          })}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            onClick={() => set("cautions", [...form.cautions, { region: "KNEE", condition: "", severity: "WATCH", guidance: "" }])}
          >
            <PlusIcon data-icon="inline-start" />
            Cuidado
          </Button>
        </CardContent>
      </Card>

      <div className="sticky bottom-20 z-10 flex flex-wrap gap-2 rounded-xl border bg-background/95 p-3 shadow-sm backdrop-blur md:bottom-4">
        {exercise.status !== "APPROVED" && (
          <Button type="button" disabled={busy} onClick={() => void run("APPROVED")}>
            Salvar e aprovar
          </Button>
        )}
        <Button type="submit" variant={exercise.status === "APPROVED" ? "default" : "outline"} disabled={busy}>
          Salvar
        </Button>
        {(exercise.status === "APPROVED" || exercise.status === "ARCHIVED" || exercise.status === "DRAFT") && (
          <Button type="button" variant="outline" disabled={busy} onClick={() => void run("IN_REVIEW")}>
            {exercise.status === "DRAFT" ? "Mandar para revisão" : "Voltar para revisão"}
          </Button>
        )}
        {exercise.status !== "ARCHIVED" && (
          <Button type="button" variant="destructive" className="ml-auto" disabled={busy} onClick={() => void run("ARCHIVED")}>
            Arquivar
          </Button>
        )}
      </div>
    </form>
  )
}
