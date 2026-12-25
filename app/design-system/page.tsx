import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { connection } from "next/server"

import { BrandMark } from "@/components/app/brand"
import { PageHeader } from "@/components/app/page-header"
import { ComponentGallery } from "@/components/design-system/component-gallery"
import { TokenValue } from "@/components/design-system/token-value"
import {
  breakpoints,
  colorGroups,
  elevations,
  layers,
  motion,
  radii,
  sizes,
  spacing,
  typeScale,
  type Token,
} from "@/components/design-system/tokens"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { getCuratorOrNull } from "@/lib/services/curation"
import { requirePageSession } from "@/lib/services/session"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Design System" }

const rules = [
  "Antes de estilizar na tela, procure o componente. Se faltar uma variação, ela entra no componente.",
  "Cor, canto, altura e sombra vêm dos tokens. Nada de código de cor solto no meio da tela.",
  "Tudo que se toca tem 44px de área, mesmo quando parece menor.",
  "Estado nunca depende só da cor: leva ícone ou texto.",
  "Todo controle mostra o foco do teclado e tem nome para o leitor de tela.",
  "A tela nasce no celular. md e lg só reorganizam o que já funciona em uma coluna.",
]

export default function DesignSystemPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-3" aria-busy="true" aria-label="Carregando Design System">
          <Skeleton className="h-12 w-64" />
          <Skeleton className="h-96" />
        </div>
      }
    >
      <DesignSystem />
    </Suspense>
  )
}

/** Página de trabalho, só para quem cuida do app (a mesma permissão da curadoria). */
async function DesignSystem() {
  await connection()
  await requirePageSession("/design-system")
  if (!(await getCuratorOrNull())) notFound()

  return (
    <>
      <PageHeader eyebrow="Prime Atleta" title="Design System" actions={<BrandMark className="size-10 max-md:hidden" />} />

      <div className="flex flex-col gap-10">
        <section aria-labelledby="ds-regras" className="flex flex-col gap-3">
          <h2 id="ds-regras" className="text-xl font-bold">
            Regras
          </h2>
          <ol className="grid gap-x-8 gap-y-3 text-sm leading-relaxed md:grid-cols-2">
            {rules.map((r, i) => (
              <li key={r} className="flex gap-3 border-t pt-3">
                <span className="metric text-base text-primary" aria-hidden>
                  {i + 1}
                </span>
                {r}
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="ds-cores" className="flex flex-col gap-3">
          <h2 id="ds-cores" className="text-xl font-bold">
            Cores
          </h2>
          <div className="grid gap-3 md:gap-4 lg:grid-cols-2">
            {colorGroups.map((g) => (
              <Card key={g.title}>
                <CardHeader>
                  <CardTitle as="h3">{g.title}</CardTitle>
                  <CardDescription>{g.note}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {g.tokens.map((t) => (
                      <li key={t.name} className="flex items-center gap-3">
                        <span
                          aria-hidden
                          className="size-11 shrink-0 rounded-lg ring-1 ring-foreground/15"
                          style={{ background: `var(--${t.name})` }}
                        />
                        <TokenText token={t} />
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section aria-labelledby="ds-tipo" className="flex flex-col gap-3">
          <h2 id="ds-tipo" className="text-xl font-bold">
            Tipografia
          </h2>
          <Card>
            <CardContent>
              <ul className="flex flex-col divide-y">
                {typeScale.map((t) => (
                  <li key={t.name} className="grid gap-1 py-3 first:pt-0 last:pb-0 md:grid-cols-[1fr_18rem] md:items-center md:gap-6">
                    <span className={t.cls}>{t.sample}</span>
                    <span className="text-xs text-muted-foreground">
                      <span className="block font-medium text-foreground">{t.name}</span>
                      {t.spec}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>

        <section aria-labelledby="ds-forma" className="flex flex-col gap-3">
          <h2 id="ds-forma" className="text-xl font-bold">
            Forma, espaço e movimento
          </h2>
          <div className="grid gap-3 md:grid-cols-2 md:gap-4">
            <Card>
              <CardHeader>
                <CardTitle as="h3">Espaçamento</CardTitle>
                <CardDescription>Múltiplos de 4px.</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col gap-2.5">
                  {spacing.map((s) => (
                    <li key={s.px} className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="w-8">
                        <span aria-hidden className="block h-4 bg-primary" style={{ width: s.px }} />
                      </span>
                      <span className="w-10 font-medium text-foreground tabular-nums">{s.px}px</span>
                      {s.use}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle as="h3">Cantos</CardTitle>
                <CardDescription>Peça maior, canto maior.</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col gap-2.5">
                  {radii.map((r) => (
                    <li key={r.name} className="flex items-center gap-3">
                      <span
                        aria-hidden
                        className="size-11 shrink-0 border-t-2 border-l-2 border-primary bg-muted"
                        style={{ borderTopLeftRadius: radiusValue[r.name] }}
                      />
                      <span className="min-w-0 text-xs text-muted-foreground">
                        <span className="block text-sm font-medium text-foreground">
                          {r.name} · {radiusValue[r.name]}px
                        </span>
                        {r.use}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle as="h3">Elevação</CardTitle>
                <CardDescription>No escuro, a superfície da frente é mais clara. A sombra só ajuda.</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="grid grid-cols-2 gap-4 rounded-lg bg-background p-4">
                  {elevations.map((e) => (
                    <li key={e.name} className={cn("flex min-h-24 flex-col justify-end rounded-lg p-3 text-xs text-muted-foreground", e.cls)}>
                      <span className="font-medium text-foreground">{e.name}</span>
                      {e.use}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle as="h3">Dimensões, tempo e camadas</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-5 sm:grid-cols-2">
                {[sizes, [...motion, ...layers]].map((group, i) => (
                  <ul key={i} className="flex flex-col gap-3">
                    {group.map((t) => (
                      <li key={t.name}>
                        <TokenText token={t} />
                      </li>
                    ))}
                  </ul>
                ))}
              </CardContent>
            </Card>

            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle as="h3">Larguras de tela</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {breakpoints.map((b) => (
                    <li key={b.name} className="text-xs text-muted-foreground">
                      <span className="block text-sm font-medium text-foreground">
                        {b.name} · {b.value}
                      </span>
                      {b.use}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </section>

        <section aria-labelledby="ds-componentes" className="flex flex-col gap-3">
          <h2 id="ds-componentes" className="text-xl font-bold">
            Componentes
          </h2>
          <ComponentGallery />
        </section>
      </div>
    </>
  )
}

/** Os cantos moram no @theme do Tailwind, que não vira variável na página. */
const radiusValue: Record<string, number> = {
  "radius-sm": 6,
  "radius-md": 8,
  "radius-lg": 12,
  "radius-xl": 18,
  "radius-2xl": 24,
}

function TokenText({ token }: { token: Token }) {
  return (
    <span className="min-w-0 text-xs text-muted-foreground">
      <span className="block text-sm font-medium text-foreground">
        {token.name} · <TokenValue name={token.name} />
      </span>
      {token.use}
    </span>
  )
}
