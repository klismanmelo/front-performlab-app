import { cn } from "@/lib/utils"

export function Brand({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "font-heading text-lg font-bold tracking-tight text-foreground",
        className
      )}
    >
      PERF<span className="text-primary">/</span>LAB
    </span>
  )
}
