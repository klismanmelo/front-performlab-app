"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { isActive, navItems } from "./nav-items"

/** Navegação lateral (tablet/desktop) */
export function SideNav() {
  const pathname = usePathname()

  return (
    <nav className="flex flex-col gap-1">
      {navItems.map((item) => {
        const active = isActive(pathname, item.href)
        const Icon = item.icon
        return (
          <Tooltip key={item.href}>
            <TooltipTrigger
              render={
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-3 text-sm whitespace-nowrap text-sidebar-foreground transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground sidebar-collapsed:justify-center sidebar-collapsed:px-0 sidebar-collapsed:py-3",
                    active && "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                  )}
                />
              }
            >
              <Icon className={cn("size-4 shrink-0 sidebar-collapsed:size-5", active && "text-primary")} />
              <span className="sidebar-collapsed:sr-only">{item.label}</span>
            </TooltipTrigger>
            {/* Só aparece com a sidebar recolhida, quando o nome está escondido. */}
            <TooltipContent side="right" className="sidebar-expanded:hidden">
              {item.label}
            </TooltipContent>
          </Tooltip>
        )
      })}
    </nav>
  )
}

/** Barra de abas inferior (iPhone) */
export function BottomNav() {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-(--z-nav) border-t bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {navItems.map((item) => {
          const active = isActive(pathname, item.href)
          const Icon = item.icon
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-(--nav-height) flex-col items-center justify-center gap-1 text-2xs text-muted-foreground transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
                  active && "font-semibold text-primary"
                )}
              >
                <Icon className="size-5" strokeWidth={active ? 2.25 : 1.75} />
                {item.short}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
