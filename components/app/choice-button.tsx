"use client"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// dark: para vencer o contorno do botão, que também é definido no tema escuro.
const selectedTone = {
  primary: "",
  success: "dark:border-success dark:bg-success/15 font-semibold text-success dark:hover:bg-success/20",
  warning: "dark:border-warning dark:bg-warning/15 font-semibold text-warning dark:hover:bg-warning/20",
  destructive: "dark:border-destructive dark:bg-destructive/15 font-semibold text-destructive dark:hover:bg-destructive/20",
}

/** Uma opção entre várias. Use `tone` só quando a opção é um estado (bem, com cuidado, mal). */
export function ChoiceButton({
  selected,
  tone = "primary",
  className,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "variant" | "className"> & {
  selected: boolean
  tone?: keyof typeof selectedTone
  className?: string
}) {
  return (
    <Button
      type="button"
      variant={selected && tone === "primary" ? "default" : "outline"}
      aria-pressed={selected}
      className={cn("h-auto min-h-(--control) py-2 whitespace-normal", selected && selectedTone[tone], className)}
      {...props}
    />
  )
}
