"use client"

import { useState } from "react"
import { ClipboardCheckIcon } from "lucide-react"

import { CheckInForm } from "@/components/atleta/check-in-form"
import { Button } from "@/components/ui/button"
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"

/** Check-in do dia sem sair do Painel. */
export function CheckInButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="secondary" className="h-10" onClick={() => setOpen(true)}>
        <ClipboardCheckIcon /> Fazer check-in
      </Button>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Check-in de hoje</DrawerTitle>
            <DrawerDescription>30 segundos. Preencha só o que souber.</DrawerDescription>
          </DrawerHeader>
          <div className="mx-auto w-full max-w-md px-4 pt-3 pb-6">
            <CheckInForm today={null} onSaved={() => setOpen(false)} />
          </div>
        </DrawerContent>
      </Drawer>
    </>
  )
}
