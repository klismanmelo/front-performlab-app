import { useId } from "react"

import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

/**
 * Campo de formulário: rótulo, controle e ajuda. Com `id` o rótulo aponta para
 * o controle; sem `id` ele nomeia um grupo de opções.
 */
export function FormField({
  id,
  label,
  hint,
  error,
  className,
  children,
}: {
  id?: string
  label: React.ReactNode
  hint?: React.ReactNode
  /** Mensagem de erro. O controle leva aria-invalid. */
  error?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  const group = useId()
  return (
    <div
      className={cn("flex min-w-0 flex-col gap-2", className)}
      {...(!id && { role: "group", "aria-labelledby": group })}
    >
      {id ? (
        <Label htmlFor={id}>{label}</Label>
      ) : (
        <p id={group} className="text-sm leading-none font-medium">
          {label}
        </p>
      )}
      {children}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}
