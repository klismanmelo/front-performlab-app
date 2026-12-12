import type { Metadata } from "next"
import { PlusIcon } from "lucide-react"

import { CheckInForm } from "@/components/atleta/check-in-form"
import { MeasurementsForm } from "@/components/atleta/measurements-form"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { athlete, heartRateZones, nextMeasurement } from "@/lib/mock-data"

export const metadata: Metadata = { title: "Atleta" }

export default function AtletaPage() {
  const profile = [
    { label: "Idade", value: athlete.age },
    { label: "Altura", value: `${athlete.heightCm} cm` },
    { label: "Posição", value: athlete.position },
    { label: "Pé", value: athlete.foot },
  ]

  return (
    <>
      <Card>
        <CardContent className="flex flex-col gap-5 md:flex-row md:items-center">
          <div className="flex items-center gap-4">
            <Avatar className="size-16 md:size-20">
              <AvatarFallback className="bg-primary font-heading text-2xl font-bold text-primary-foreground">
                {athlete.initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold md:text-3xl">{athlete.name}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{athlete.bio}</p>
            </div>
          </div>
          <dl className="grid grid-cols-4 gap-2 md:ml-auto md:w-auto">
            {profile.map((p) => (
              <div key={p.label} className="rounded-lg bg-muted/60 px-3 py-2 md:min-w-20">
                <dt className="text-[11px] text-muted-foreground">{p.label}</dt>
                <dd className="font-heading font-bold">{p.value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <div className="mt-3 grid gap-3 md:mt-4 md:gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-bold">Check-in diário</CardTitle>
            <CardDescription>30 segundos ao acordar · alimenta a prontidão</CardDescription>
          </CardHeader>
          <CardContent>
            <CheckInForm />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-bold">Medidas corporais</CardTitle>
            <CardDescription>{nextMeasurement}</CardDescription>
          </CardHeader>
          <CardContent>
            <MeasurementsForm />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-bold">Zonas de frequência cardíaca</CardTitle>
            <CardDescription>Estimadas pela idade · refazer com teste de campo</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-3">
              {heartRateZones.map((z) => (
                <li key={z.zone} className="grid grid-cols-[2rem_1fr_4.5rem] items-center gap-3 text-sm">
                  <span className="font-heading font-semibold">{z.zone}</span>
                  <div className="flex flex-col gap-1">
                    <span className="h-2 rounded-full" style={{ background: z.color }} />
                    <span className="text-[11px] text-muted-foreground">{z.label}</span>
                  </div>
                  <span className="text-right text-muted-foreground tabular-nums">{z.range}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-bold">Equipamentos e saúde</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              {athlete.equipment.map((item) => (
                <Badge key={item} variant="secondary" className="h-7 px-3 text-xs">
                  {item}
                </Badge>
              ))}
            </div>
            <div className="rounded-lg bg-muted/60 p-3">
              <p className="text-xs text-muted-foreground">Lesões e restrições</p>
              <p className="mt-1 text-sm font-medium">{athlete.injuries}</p>
            </div>
            <Button variant="outline" className="h-11 border-dashed">
              <PlusIcon /> Registrar dor ou lesão
            </Button>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
