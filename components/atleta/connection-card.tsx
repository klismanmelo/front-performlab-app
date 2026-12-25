import { ChevronDownIcon } from "lucide-react"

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
    <details open={open} className="group/connection rounded-xl bg-card text-sm ring-1 ring-foreground/10">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-xl p-4 transition-colors hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
        <h3 className="min-w-0 flex-1 text-base font-semibold">{title}</h3>
        <Badge variant="outline" className={active ? "border-success/40 text-success" : "text-muted-foreground"}>
          {status}
        </Badge>
        <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-open/connection:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="flex flex-col gap-4 px-4 pb-4">
        <p className="text-muted-foreground">{description}</p>
        {children}
      </div>
    </details>
  )
}
