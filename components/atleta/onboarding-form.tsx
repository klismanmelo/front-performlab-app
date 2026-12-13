"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import { api, errorMessage } from "@/lib/api-client"
import { initialProfileForm, profilePayload, ProfileFields, type ProfileForm } from "./profile-fields"

/** Perfil inicial da conta nova. "Pular" deixa para depois (tela Atleta). */
export function OnboardingForm({ name }: { name: string }) {
  const router = useRouter()
  const [saving, setSaving] = useState<"save" | "skip" | null>(null)
  const [form, setForm] = useState<ProfileForm>(() =>
    initialProfileForm({
      name,
      birthDate: null,
      heightCm: null,
      position: null,
      dominantFoot: null,
      maxHeartRate: null,
      equipment: [],
      injuries: null,
    })
  )

  async function finish(skip: boolean) {
    setSaving(skip ? "skip" : "save")
    try {
      await api("/onboarding", { method: "POST", body: { profile: skip ? null : profilePayload(form) } })
      router.replace("/")
      router.refresh()
    } catch (error) {
      setSaving(null)
      toast.add({ title: "Não foi possível salvar", description: errorMessage(error), type: "error" })
    }
  }

  return (
    <form
      method="post"
      onSubmit={(e) => {
        e.preventDefault()
        void finish(false)
      }}
      className="flex flex-col gap-4"
    >
      <ProfileFields form={form} onChange={(key, value) => setForm((f) => ({ ...f, [key]: value }))} />
      <div className="flex flex-col gap-2 pt-2">
        <Button type="submit" size="lg" className="h-11" disabled={saving !== null}>
          {saving === "save" ? "Salvando…" : "Salvar e começar"}
        </Button>
        <Button type="button" variant="ghost" size="lg" className="h-11" disabled={saving !== null} onClick={() => finish(true)}>
          {saving === "skip" ? "Preparando…" : "Pular por agora"}
        </Button>
      </div>
    </form>
  )
}
