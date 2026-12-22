"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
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
  brandBackdrop,
  canvasToBlob,
  composeStory,
  renderSticker,
  type Sticker,
  type StoryPosition,
} from "@/lib/share/stickers"
import { cn } from "@/lib/utils"

/** "story": imagem 1080×1920 pronta com o fundo da marca, sem foto (só no resumo da semana). */
type Mode = "story" | "sticker" | "photo"

const POSITIONS: { key: StoryPosition; label: string }[] = [
  { key: "top", label: "Em cima" },
  { key: "middle", label: "No meio" },
  { key: "bottom", label: "Embaixo" },
]

const FILE_NAMES: Record<Sticker["kind"], string> = {
  water: "agua",
  recovery: "prontidao",
  sleep: "sono",
  workout: "treino",
  week: "semana",
}

const TITLES: Record<Sticker["kind"], string> = {
  water: "Adesivo de água",
  recovery: "Adesivo de prontidão",
  sleep: "Adesivo de sono",
  workout: "Adesivo do treino",
  week: "Sua semana no Stories",
}

type Loader = () => Sticker | Promise<Sticker>

/**
 * Botão "Compartilhar" + gaveta que gera o adesivo do Prime Atleta para o
 * Instagram Stories: PNG transparente (copiar e colar sobre a foto no
 * Instagram) ou a imagem pronta 1080×1920 com uma foto do aparelho.
 */
export function ShareStickerButton({
  sticker,
  className,
  label = "Compartilhar",
  iconOnly = false,
}: {
  /** Lido só quando a gaveta abre, para o adesivo sair com os números do momento. */
  sticker: Loader
  className?: string
  label?: string
  /** Só o ícone (listas); o texto vira o nome acessível. */
  iconOnly?: boolean
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        type="button"
        variant={iconOnly ? "ghost" : "outline"}
        size={iconOnly ? "icon-sm" : "sm"}
        className={className}
        aria-label={iconOnly ? label : undefined}
        title={iconOnly ? label : undefined}
        onClick={() => setOpen(true)}
      >
        <Share2Icon />
        {!iconOnly && label}
      </Button>
      <ShareStickerDrawer open={open} onOpenChange={setOpen} sticker={sticker} />
    </>
  )
}

/** A gaveta sozinha, para abrir sem botão (ex.: logo depois de salvar o treino). */
export function ShareStickerDrawer({
  open,
  onOpenChange,
  sticker,
  title,
  description = "Para postar no Instagram Stories.",
  footer,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  sticker: Loader
  title?: string
  description?: string
  /** Ação extra no fim da gaveta (ex.: "Concluir"). */
  footer?: ReactNode
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-h-[92dvh] pb-[env(safe-area-inset-bottom)] md:mx-auto md:max-w-md">
        {/* Montado só com a gaveta aberta: cada abertura lê os números do momento. */}
        {open && <StickerLoader sticker={sticker} title={title} description={description} />}
        {footer && <div className="px-4 pb-4">{footer}</div>}
      </DrawerContent>
    </Drawer>
  )
}

type LoadState = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; data: Sticker }

function StickerLoader({ sticker, title, description }: { sticker: Loader; title?: string; description: string }) {
  const [state, setState] = useState<LoadState>({ status: "loading" })
  const [load] = useState(() => sticker)

  useEffect(() => {
    let cancelled = false
    Promise.resolve()
      .then(load)
      .then((data) => {
        if (!cancelled) setState({ status: "ready", data })
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ status: "error", message: error instanceof Error ? error.message : "Tente de novo." })
      })
    return () => {
      cancelled = true
    }
  }, [load])

  const data = state.status === "ready" ? state.data : null
  return (
    <>
      <DrawerHeader className="text-left md:text-left">
        <DrawerTitle className="text-lg font-bold">{title ?? (data ? TITLES[data.kind] : "Adesivo")}</DrawerTitle>
        <DrawerDescription className="text-left">{description}</DrawerDescription>
      </DrawerHeader>
      {data && <StickerEditor sticker={data} />}
      {state.status === "loading" && (
        <div className="grid h-48 place-items-center">
          <ImageIcon className="size-6 animate-pulse text-muted-foreground" aria-label="Gerando o adesivo" />
        </div>
      )}
      {state.status === "error" && (
        <p className="px-4 pb-4 text-sm text-muted-foreground">Não deu para gerar o adesivo: {state.message}</p>
      )}
    </>
  )
}

function StickerEditor({ sticker }: { sticker: Sticker }) {
  const hasStory = sticker.kind === "week"
  const [mode, setMode] = useState<Mode>(hasStory ? "story" : "sticker")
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
      const canvas =
        mode === "story"
          ? composeStory(brandBackdrop(), stickerCanvas, "middle")
          : mode === "photo" && photo
            ? composeStory(photo, stickerCanvas, position)
            : stickerCanvas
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

  const fileName = `prime-atleta-${FILE_NAMES[sticker.kind]}${mode === "story" || (mode === "photo" && photo) ? "-story" : ""}.png`
  const file = output ? new File([output.blob], fileName, { type: "image/png" }) : null
  const canShare = typeof navigator !== "undefined" && !!file && !!navigator.canShare?.({ files: [file] })
  const canCopy = typeof window !== "undefined" && "ClipboardItem" in window && !!navigator.clipboard?.write
  const stickerOnly = mode === "sticker" || (mode === "photo" && !photo)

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
      <div className={cn("grid gap-1 rounded-lg bg-muted p-1", hasStory ? "grid-cols-3" : "grid-cols-2")} role="tablist" aria-label="Formato">
        {(
          [
            ...(hasStory ? [["story", "Story pronto"] as const] : []),
            ["sticker", "Só o adesivo"] as const,
            ["photo", "Com foto"] as const,
          ]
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
          stickerOnly ? "checkerboard min-h-40 p-3" : "aspect-[9/16] max-h-[52dvh] w-auto"
        )}
      >
        {output ? (
          // eslint-disable-next-line @next/next/no-img-element -- blob gerado no aparelho
          <img src={output.url} alt="Prévia da imagem para o Stories" className="max-h-[42dvh] w-full object-contain" />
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
      ) : mode === "photo" ? (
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
      ) : null}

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
