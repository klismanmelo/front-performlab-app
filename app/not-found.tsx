
import { BrandMark } from "@/components/app/brand"
import { ButtonLink } from "@/components/ui/button-link"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"

export default function NotFound() {
  return (
    <Empty className="min-h-[60dvh]">
      <EmptyHeader>
        <EmptyMedia>
          <BrandMark className="size-12" />
        </EmptyMedia>
        <EmptyTitle className="text-2xl">Essa página não existe</EmptyTitle>
        <EmptyDescription>O endereço mudou ou foi digitado errado. Seus dados continuam no lugar.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <ButtonLink href="/">
          Ir para o Painel
        </ButtonLink>
      </EmptyContent>
    </Empty>
  )
}
