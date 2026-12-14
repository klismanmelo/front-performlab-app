"use client"

import { useEffect, useSyncExternalStore } from "react"
import { PanelLeftCloseIcon, PanelLeftOpenIcon } from "lucide-react"

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { SIDEBAR_STORAGE_KEY, SIDEBAR_WIDE_QUERY, type SidebarState } from "@/lib/sidebar"
import { cn } from "@/lib/utils"

const html = () => document.documentElement

function readState(): SidebarState {
  return html().dataset.sidebar === "collapsed" ? "collapsed" : "expanded"
}

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(html(), { attributes: true, attributeFilter: ["data-sidebar"] })
  return () => observer.disconnect()
}

function setState(state: SidebarState, remember: boolean) {
  html().dataset.sidebar = state
  if (remember) {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, state)
    } catch {}
  }
}

/** Botão que recolhe/abre a sidebar (atalho ⌘B / Ctrl+B). A escolha fica salva no aparelho. */
export function SidebarToggle({ className }: { className?: string }) {
  const state = useSyncExternalStore(subscribe, readState, () => "expanded" as const)
  const collapsed = state === "collapsed"
  const toggle = () => setState(collapsed ? "expanded" : "collapsed", true)

  useEffect(() => {
    // Sem escolha salva, acompanha a largura (ex.: iPad girando).
    const mql = matchMedia(SIDEBAR_WIDE_QUERY)
    const onWidth = () => {
      let saved: string | null = null
      try {
        saved = localStorage.getItem(SIDEBAR_STORAGE_KEY)
      } catch {}
      if (!saved) setState(mql.matches ? "expanded" : "collapsed", false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "b" && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) {
        e.preventDefault()
        setState(readState() === "collapsed" ? "expanded" : "collapsed", true)
      }
    }
    mql.addEventListener("change", onWidth)
    window.addEventListener("keydown", onKey)
    return () => {
      mql.removeEventListener("change", onWidth)
      window.removeEventListener("keydown", onKey)
    }
  }, [])

  const label = collapsed ? "Abrir menu" : "Recolher menu"
  const Icon = collapsed ? PanelLeftOpenIcon : PanelLeftCloseIcon

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            onClick={toggle}
            aria-label={label}
            aria-expanded={!collapsed}
            aria-controls="app-sidebar"
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
              className
            )}
          />
        }
      >
        <Icon className="size-[18px]" />
      </TooltipTrigger>
      <TooltipContent side="right">
        {label} <kbd className="ml-1 rounded bg-background/20 px-1 font-sans text-[10px]">⌘B</kbd>
      </TooltipContent>
    </Tooltip>
  )
}
