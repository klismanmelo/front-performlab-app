import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"

const sizes = { sm: "size-8 text-xs", lg: "size-16 text-2xl md:size-20" }

/** As iniciais do atleta, com o mesmo desenho no menu, no topo e no perfil. */
export function AthleteAvatar({ initials, size = "sm" }: { initials: string; size?: keyof typeof sizes }) {
  return (
    <Avatar className={sizes[size]} aria-hidden>
      <AvatarFallback className={cn("bg-primary font-heading font-bold text-primary-foreground", sizes[size])}>
        {initials}
      </AvatarFallback>
    </Avatar>
  )
}
