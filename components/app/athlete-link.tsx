import Link from "next/link"

import { getAthleteBadge } from "@/lib/services/athlete"
import { AthleteAvatar } from "./athlete-avatar"
import { sidebarItem } from "./sidebar-item"

/** Quem está usando o app. Leva ao perfil. Sem login não mostra nada. */
export async function AthleteLink({ variant }: { variant: "header" | "sidebar" }) {
  const athlete = await getAthleteBadge()
  if (!athlete) return null
  if (variant === "header") {
    return (
      <Link
        href="/atleta"
        aria-label={`Seu perfil, ${athlete.name}`}
        className="grid size-(--control) place-items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <AthleteAvatar initials={athlete.initials} />
      </Link>
    )
  }
  return (
    <Link href="/atleta" title={athlete.name} className={sidebarItem()}>
      <AthleteAvatar initials={athlete.initials} />
      <span className="min-w-0 flex-1 truncate font-medium text-foreground sidebar-collapsed:sr-only">{athlete.name}</span>
    </Link>
  )
}
