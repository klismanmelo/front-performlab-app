import { cn } from "@/lib/utils"

export function PageHeader({
  eyebrow,
  title,
  actions,
  className,
}: {
  eyebrow?: React.ReactNode
  title: React.ReactNode
  actions?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "mb-5 flex flex-col gap-4 md:mb-7 md:flex-row md:items-end md:justify-between",
        className
      )}
    >
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1 text-[11px] font-medium tracking-[0.12em] text-muted-foreground uppercase md:text-xs">
            {eyebrow}
          </p>
        )}
        <h1 className="text-3xl font-bold md:text-4xl">{title}</h1>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
