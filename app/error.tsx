"use client"

import { useEffect } from "react"
import Link from "next/link"

import { BrandMark } from "@/components/app/brand"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <Empty className="min-h-[60dvh]" role="alert">
      <EmptyHeader>
        <EmptyMedia>
          <BrandMark className="size-12" />
        </EmptyMedia>
        <EmptyTitle className="text-2xl font-bold">Não deu para abrir esta tela</EmptyTitle>
        <EmptyDescription>Pode ser a internet ou uma falha nossa. O que você já salvou não se perde.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button size="lg" className="h-11 px-5 text-base font-semibold" onClick={() => retry()}>
          Tentar de novo
        </Button>
        <Button variant="link" nativeButton={false} render={<Link href="/" />}>
          Ir para o Painel
        </Button>
      </EmptyContent>
    </Empty>
  )
}
