import Image from "next/image"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Brand } from "./brand"

/**
 * Telas de entrada, sem o menu do app: login, cadastro e boas-vindas. No
 * celular a marca abre a tela; no computador ela divide o espaço com a foto.
 */
export function EntryLayout({
  title,
  description,
  children,
}: {
  title: string
  description: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <div className="relative isolate hidden flex-col justify-between overflow-hidden border-r p-10 lg:sticky lg:top-0 lg:flex lg:h-dvh xl:p-14">
        <Image
          src="/landing/foto-futebol-noite.webp"
          alt=""
          fill
          priority
          sizes="(min-width: 1024px) 55vw, 1px"
          className="-z-20 object-cover object-[50%_60%]"
        />
        <div className="absolute inset-0 -z-10 bg-linear-to-t from-background via-background/40 to-background/70" />
        <Brand className="text-xl" />
        <div className="max-w-lg">
          <p className="font-heading text-5xl leading-[1.02] font-bold tracking-tight xl:text-6xl">
            Chegue inteiro <span className="block text-primary">no jogo.</span>
          </p>
          <p className="mt-4 text-lg text-foreground/80">
            Treino, sono e recuperação em uma resposta por dia: o que fazer hoje.
          </p>
        </div>
      </div>

      <div className="flex flex-col items-center px-4 pt-[calc(2rem+env(safe-area-inset-top))] pb-[calc(3rem+env(safe-area-inset-bottom))] sm:pt-14 lg:justify-center lg:px-10 lg:py-12">
        <Brand className="mb-8 text-2xl lg:hidden" />
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle as="h1" className="text-2xl">
              {title}
            </CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent>{children}</CardContent>
        </Card>
      </div>
    </main>
  )
}
