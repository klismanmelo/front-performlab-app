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
import { toast } from "@/components/ui/toast"
import { api, errorMessage } from "@/lib/api-client"
import type { AthleteProfile } from "@/lib/services/athlete"
import { initialProfileForm as initial, profilePayload, ProfileFields } from "./profile-fields"

export function ProfileDialog({ profile }: { profile: AthleteProfile }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(() => initial(profile))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await api("/athlete", { method: "PATCH", body: profilePayload(form) })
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

          <ProfileFields form={form} onChange={(key, value) => setForm((f) => ({ ...f, [key]: value }))} />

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
