"use client"

import { useEffect } from "react"

import { BrandMark } from "@/components/app/brand"
import { Button } from "@/components/ui/button"
import { ButtonLink } from "@/components/ui/button-link"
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
        <EmptyTitle className="text-2xl">Não deu para abrir esta tela</EmptyTitle>
        <EmptyDescription>Pode ser a internet ou uma falha nossa. O que você já salvou não se perde.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button onClick={() => retry()}>
          Tentar de novo
        </Button>
        <ButtonLink href="/" variant="link">
          Ir para o Painel
        </ButtonLink>
      </EmptyContent>
    </Empty>
  )
}
