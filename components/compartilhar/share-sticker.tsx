"use client"

import { useEffect, useRef, useState } from "react"
import { CopyIcon, DownloadIcon, ImageIcon, ImagePlusIcon, Share2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Switch } from "@/components/ui/switch"
import { toast } from "@/components/ui/toast"
import {
  canvasToBlob,
  composeStory,
  renderSticker,
  type Sticker,
  type StoryPosition,
} from "@/lib/share/stickers"
import { cn } from "@/lib/utils"

type Mode = "sticker" | "photo"

const POSITIONS: { key: StoryPosition; label: string }[] = [
  { key: "top", label: "Em cima" },
  { key: "middle", label: "No meio" },
  { key: "bottom", label: "Embaixo" },
]

const FILE_NAMES: Record<Sticker["kind"], string> = {
  water: "agua",
  recovery: "prontidao",
  sleep: "sono",
}

const TITLES: Record<Sticker["kind"], string> = {
  water: "Adesivo de água",
  recovery: "Adesivo de prontidão",
  sleep: "Adesivo de sono",
}

/**
 * Botão "Compartilhar" + gaveta que gera o adesivo do Prime Atleta para o
 * Instagram Stories: PNG transparente (copiar e colar sobre a foto no
 * Instagram) ou a imagem pronta 1080×1920 com uma foto do aparelho.
 */
export function ShareStickerButton({
  sticker,
  className,
  label = "Compartilhar",
}: {
  /** Lido só quando a gaveta abre, para o adesivo sair com os números do momento. */
  sticker: () => Sticker
  className?: string
  label?: string
}) {
  const [open, setOpen] = useState(false)
  const [data, setData] = useState<Sticker | null>(null)

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={className}
        onClick={() => {
          setData(sticker())
          setOpen(true)
        }}
      >
        <Share2Icon />
        {label}
      </Button>
      <DrawerContent className="pb-[env(safe-area-inset-bottom)] md:mx-auto md:max-w-md">
        <DrawerHeader className="text-left md:text-left">
          <DrawerTitle className="text-lg font-bold">{data ? TITLES[data.kind] : "Adesivo"}</DrawerTitle>
          <DrawerDescription className="text-left">Para postar no Instagram Stories.</DrawerDescription>
        </DrawerHeader>
        {open && data && <StickerEditor sticker={data} />}
      </DrawerContent>
    </Drawer>
  )
}

function StickerEditor({ sticker }: { sticker: Sticker }) {
  const [mode, setMode] = useState<Mode>("sticker")
  const [backdrop, setBackdrop] = useState(false)
  const [position, setPosition] = useState<StoryPosition>("bottom")
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null)
  const [output, setOutput] = useState<{ blob: Blob; url: string } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  // Gera a imagem de novo a cada mudança de opção.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const stickerCanvas = await renderSticker(sticker, { backdrop })
      const canvas = mode === "photo" && photo ? composeStory(photo, stickerCanvas, position) : stickerCanvas
      const blob = await canvasToBlob(canvas)
      if (cancelled) return
      setOutput((prev) => {
        if (prev) URL.revokeObjectURL(prev.url)
        return { blob, url: URL.createObjectURL(blob) }
      })
    })().catch(() => {
      if (!cancelled) toast.add({ title: "Não foi possível gerar a imagem", type: "error" })
    })
    return () => {
      cancelled = true
    }
  }, [sticker, backdrop, mode, photo, position])

  // Libera a última imagem quando a gaveta fecha.
  const lastUrl = useRef<string | null>(null)
  useEffect(() => {
    lastUrl.current = output?.url ?? null
  }, [output])
  useEffect(
    () => () => {
      if (lastUrl.current) URL.revokeObjectURL(lastUrl.current)
    },
    []
  )

  const pickPhoto = (file: File | undefined) => {
    if (!file) return
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      setPhoto((prev) => {
        if (prev) URL.revokeObjectURL(prev.src)
        return img
      })
      setMode("photo")
    }
    img.onerror = () => toast.add({ title: "Não deu para abrir essa foto", type: "error" })
    img.src = url
  }

  const fileName = `prime-atleta-${FILE_NAMES[sticker.kind]}${mode === "photo" && photo ? "-story" : ""}.png`
  const file = output ? new File([output.blob], fileName, { type: "image/png" }) : null
  const canShare = typeof navigator !== "undefined" && !!file && !!navigator.canShare?.({ files: [file] })
  const canCopy = typeof window !== "undefined" && "ClipboardItem" in window && !!navigator.clipboard?.write
  const stickerOnly = mode === "sticker" || !photo

  const share = async () => {
    if (!file) return
    try {
      await navigator.share({ files: [file] })
    } catch (error) {
      if ((error as Error).name !== "AbortError") toast.add({ title: "Não foi possível compartilhar", type: "error" })
    }
  }

  const copy = async () => {
    if (!output) return
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": output.blob })])
      toast.add({
        title: "Adesivo copiado",
        description: "No Instagram, abra o Stories com sua foto, toque e segure na tela e escolha Colar.",
        type: "success",
      })
    } catch {
      toast.add({ title: "Não foi possível copiar", description: "Use Salvar imagem.", type: "error" })
    }
  }

  const download = () => {
    if (!output) return
    const a = document.createElement("a")
    a.href = output.url
    a.download = fileName
    a.click()
  }

  return (
    <div className="flex flex-col gap-4 overflow-y-auto p-4 pt-0">
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1" role="tablist" aria-label="Formato">
        {(
          [
            ["sticker", "Só o adesivo"],
            ["photo", "Com foto"],
          ] as const
        ).map(([key, text]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={mode === key}
            onClick={() => (key === "photo" && !photo ? fileInput.current?.click() : setMode(key))}
            className={cn(
              "h-9 rounded-md text-sm font-medium text-muted-foreground transition-colors",
              mode === key && "bg-background text-foreground shadow-sm"
            )}
          >
            {text}
          </button>
        ))}
      </div>

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          pickPhoto(e.target.files?.[0])
          e.target.value = ""
        }}
      />

      <div
        className={cn(
          "relative mx-auto grid w-full place-items-center overflow-hidden rounded-xl border",
          stickerOnly ? "checkerboard aspect-[1080/560] p-3" : "aspect-[9/16] max-h-[52dvh] w-auto"
        )}
      >
        {output ? (
          // eslint-disable-next-line @next/next/no-img-element -- blob gerado no aparelho
          <img src={output.url} alt="Prévia da imagem para o Stories" className="max-h-full w-full object-contain" />
        ) : (
          <ImageIcon className="size-6 animate-pulse text-muted-foreground" />
        )}
      </div>

      {stickerOnly ? (
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>
            Fundo escuro
            <span className="block text-xs text-muted-foreground">Lê melhor em fotos claras.</span>
          </span>
          <Switch checked={backdrop} onCheckedChange={setBackdrop} />
        </label>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1" aria-label="Posição do adesivo">
            {POSITIONS.map((p) => (
              <button
                key={p.key}
                type="button"
                aria-pressed={position === p.key}
                onClick={() => setPosition(p.key)}
                className={cn(
                  "h-8 rounded-md text-xs font-medium text-muted-foreground",
                  position === p.key && "bg-background text-foreground shadow-sm"
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={backdrop} onCheckedChange={setBackdrop} />
              Fundo escuro
            </label>
            <Button type="button" variant="ghost" size="sm" onClick={() => fileInput.current?.click()}>
              <ImagePlusIcon />
              Trocar foto
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        {canShare && (
          <Button type="button" size="lg" className="h-11 text-base font-semibold" disabled={!output} onClick={share}>
            <Share2Icon />
            {stickerOnly ? "Compartilhar adesivo" : "Compartilhar no Stories"}
          </Button>
        )}
        <div className="grid grid-cols-2 gap-2">
          {stickerOnly && canCopy && (
            <Button type="button" variant="outline" className="h-10" disabled={!output} onClick={copy}>
              <CopyIcon />
              Copiar adesivo
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            className={cn("h-10", !(stickerOnly && canCopy) && "col-span-2")}
            disabled={!output}
            onClick={download}
          >
            <DownloadIcon />
            Salvar imagem
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          {stickerOnly
            ? "Dica: copie o adesivo, abra o Stories com sua foto no Instagram, toque e segure na tela e escolha Colar. O fundo fica transparente."
            : "No iPhone, Compartilhar no Stories abre a lista de apps: escolha o Instagram e depois Stories."}
        </p>
      </div>
    </div>
  )
}
