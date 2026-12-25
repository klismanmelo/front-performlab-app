import { cn } from "@/lib/utils"

/** Aparência de tudo o que é clicável no menu lateral: telas, atalhos e sair. */
export function sidebarItem(className?: string) {
  return cn(
    "flex min-h-(--control) w-full items-center gap-3 rounded-lg px-3 py-1.5 text-left text-sm whitespace-nowrap text-sidebar-foreground transition-colors outline-none hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 sidebar-collapsed:justify-center sidebar-collapsed:px-0",
    className
  )
}

export function SidebarButton({ className, ...props }: React.ComponentProps<"button">) {
  return <button type="button" className={sidebarItem(className)} {...props} />
}
