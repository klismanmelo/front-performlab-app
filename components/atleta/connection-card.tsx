import { Disclosure } from "@/components/app/disclosure"
import { Badge } from "@/components/ui/badge"

/** Uma fonte de dados: nome e situação à vista, instruções só ao abrir. */
export function ConnectionCard({
  title,
  description,
  status,
  active,
  open,
  children,
}: {
  title: string
  description: string
  status: string
  active: boolean
  open?: boolean
  children: React.ReactNode
}) {
  return (
    <Disclosure
      variant="card"
      open={open}
      label={<h3 className="min-w-0 flex-1 text-base font-semibold">{title}</h3>}
      trailing={<Badge variant={active ? "success" : "outline"}>{status}</Badge>}
    >
      <div className="flex flex-col gap-4 px-4 pb-4">
        <p className="text-muted-foreground">{description}</p>
        {children}
      </div>
    </Disclosure>
  )
}
