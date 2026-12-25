import Image from "next/image"

import { cn } from "@/lib/utils"

export type Shot = { src: string; w: number; h: number; alt: string }

/** Tela do app dentro de um aparelho. O corte é sempre o de um iPhone (390 × 844). */
export function PhoneFrame({ shot, className }: { shot: Shot; className?: string }) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-[13%/6%] border-4 border-secondary bg-background shadow-2xl ring-1 ring-foreground/15",
        className
      )}
    >
      <Image src={shot.src} alt={shot.alt} width={shot.w} height={shot.h} sizes="16rem" className="h-auto w-full" />
    </div>
  )
}
