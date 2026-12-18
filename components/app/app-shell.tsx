import { RefreshCwIcon } from "lucide-react"

import { syncStatus } from "@/lib/mock-data"
import { WaterQuickButton } from "@/components/agua/water-quick-button"
import { RecoveryQuickButton } from "@/components/recuperacao/recovery-quick-button"
import { BottomNav, SideNav } from "./app-nav"
import { Brand, BrandMark } from "./brand"
import { SidebarToggle } from "./sidebar-toggle"
import { SignOutButton } from "./sign-out-button"

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      {/* Sidebar: aberta (w-60) ou recolhida em ícones (iPad), ver lib/sidebar.ts */}
      <aside
        id="app-sidebar"
        aria-label="Menu"
        className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-8 overflow-x-hidden border-r bg-sidebar px-4 py-7 transition-[width,padding] duration-200 ease-out motion-reduce:transition-none md:flex sidebar-collapsed:w-[4.5rem] sidebar-collapsed:px-3"
      >
        <div className="flex items-center justify-between gap-2 pl-3 sidebar-collapsed:flex-col sidebar-collapsed:gap-5 sidebar-collapsed:pl-0">
          <Brand className="sidebar-collapsed:hidden" />
          <BrandMark className="hidden size-8 sidebar-collapsed:block" />
          <SidebarToggle className="-mr-1 sidebar-collapsed:mr-0" />
        </div>
        <div className="flex flex-col gap-3">
          <SideNav />
          <div className="flex flex-col gap-1 border-t pt-3">
            <WaterQuickButton variant="sidebar" />
            <RecoveryQuickButton />
          </div>
        </div>
        <div className="mt-auto flex flex-col gap-3">
          <SignOutButton collapsible />
          <div className="rounded-xl border bg-card/60 p-3 text-xs leading-relaxed text-muted-foreground sidebar-collapsed:hidden">
            <RefreshCwIcon className="mb-1.5 size-3.5 text-primary" />
            {syncStatus.label}
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background/85 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-xl md:hidden">
          <div className="flex h-14 items-center">
            <Brand />
          </div>
          <div className="flex items-center gap-1">
            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground max-[420px]:hidden">
              <RefreshCwIcon className="size-3 text-primary" />
              {syncStatus.short}
            </span>
            <WaterQuickButton variant="header" />
            <SignOutButton className="px-2 text-xs text-muted-foreground" />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:px-8 md:pt-8 md:pb-12">
          {children}
        </main>
      </div>

      <BottomNav />
    </div>
  )
}
