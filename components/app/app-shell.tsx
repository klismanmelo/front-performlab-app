import { RefreshCwIcon } from "lucide-react"

import { syncStatus } from "@/lib/mock-data"
import { BottomNav, SideNav } from "./app-nav"
import { Brand } from "./brand"
import { SignOutButton } from "./sign-out-button"

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-8 border-r bg-sidebar px-4 py-7 md:flex">
        <div className="px-3">
          <Brand />
        </div>
        <SideNav />
        <div className="mt-auto flex flex-col gap-3">
          <SignOutButton />
          <div className="rounded-xl border bg-card/60 p-3 text-xs leading-relaxed text-muted-foreground">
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
            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <RefreshCwIcon className="size-3 text-primary" />
              {syncStatus.short}
            </span>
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
