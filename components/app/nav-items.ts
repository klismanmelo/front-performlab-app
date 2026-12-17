import {
  HistoryIcon,
  LayoutGridIcon,
  TimerIcon,
  TrendingUpIcon,
  UserIcon,
  type LucideIcon,
} from "lucide-react"

export type NavItem = {
  href: string
  label: string
  short: string
  icon: LucideIcon
}

export const navItems: NavItem[] = [
  { href: "/", label: "Painel", short: "Painel", icon: LayoutGridIcon },
  { href: "/treino", label: "Registrar treino", short: "Treino", icon: TimerIcon },
  { href: "/historico", label: "Histórico", short: "Histórico", icon: HistoryIcon },
  { href: "/evolucao", label: "Evolução", short: "Evolução", icon: TrendingUpIcon },
  { href: "/atleta", label: "Atleta", short: "Atleta", icon: UserIcon },
]

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href)
}
