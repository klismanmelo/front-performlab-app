"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "@/components/ui/toast"
import { checkInFields } from "@/lib/mock-data"

export function CheckInForm() {
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        toast.add({
          title: "Check-in salvo (demonstração)",
          description: "Nada foi enviado ainda: as telas usam dados ilustrativos.",
          type: "success",
        })
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        {checkInFields.map((f) => (
          <div key={f.id} className="flex flex-col gap-2">
            <Label htmlFor={`ci-${f.id}`} className="text-xs font-normal text-muted-foreground">
              {f.label}
            </Label>
            <Input id={`ci-${f.id}`} placeholder={f.placeholder} inputMode={f.inputMode} className="h-11" />
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        HRV, FC de repouso e VO2 máx vêm do Apple Watch automaticamente.
      </p>
      <Button type="submit" size="lg" className="h-12 text-base font-semibold">
        Salvar check-in
      </Button>
    </form>
  )
}
