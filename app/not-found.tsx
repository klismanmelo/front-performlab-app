import Link from "next/link"

import { BrandMark } from "@/components/app/brand"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"

export default function NotFound() {
  return (
    <Empty className="min-h-[60dvh]">
      <EmptyHeader>
        <EmptyMedia>
          <BrandMark className="size-12" />
        </EmptyMedia>
        <EmptyTitle className="text-2xl font-bold">Essa página não existe</EmptyTitle>
        <EmptyDescription>O endereço mudou ou foi digitado errado. Seus dados continuam no lugar.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button size="lg" className="h-11 px-5 text-base font-semibold" nativeButton={false} render={<Link href="/" />}>
          Ir para o Painel
        </Button>
      </EmptyContent>
    </Empty>
  )
}
