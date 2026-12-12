"use client"

import { CameraIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "@/components/ui/toast"
import { measurementFields } from "@/lib/mock-data"

const photos = ["Foto frente", "Foto lado", "Foto costas"]

export function MeasurementsForm() {
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        toast.add({
          title: "Medidas salvas (demonstração)",
          description: "Nada foi enviado ainda: as telas usam dados ilustrativos.",
          type: "success",
        })
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        {measurementFields.map((f) => (
          <div key={f.id} className="flex flex-col gap-2">
            <Label htmlFor={`m-${f.id}`} className="text-xs font-normal text-muted-foreground">
              {f.label}
            </Label>
            <Input id={`m-${f.id}`} placeholder={f.placeholder} inputMode="decimal" className="h-11" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {photos.map((label) => (
          <label
            key={label}
            className="flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-muted/40 text-xs text-muted-foreground transition-colors hover:bg-muted/70"
          >
            <CameraIcon className="size-5" />
            {label}
            <input type="file" accept="image/*" capture="environment" className="sr-only" />
          </label>
        ))}
      </div>
      <Button type="submit" variant="outline" size="lg" className="h-12 text-base">
        Salvar medidas
      </Button>
    </form>
  )
}
