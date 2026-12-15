/*
 * Adesivos de compartilhamento (Instagram Stories), desenhados no próprio
 * navegador com canvas: nada sobe para o servidor.
 *
 * Cada adesivo é um PNG com fundo transparente, para o atleta colar por cima
 * de uma foto no Instagram. Também dá para montar a imagem final 1080×1920 com
 * uma foto do aparelho (`composeStory`).
 */

export type WaterSticker = {
  kind: "water"
  totalMl: number
  goalMl: number
  /** Maior sensação térmica do dia na região do atleta, se houver. */
  apparentC: number | null
  /** "dia de jogo com calor alto"... (lib/water.ts → goalReason). */
  reason: string | null
  dateLabel: string
}

export type RecoverySticker = {
  kind: "recovery"
  score: number
  headline: string
  sleepMinutes: number | null
  restingHr: number | null
  hrv: number | null
  dateLabel: string
}

export type Sticker = WaterSticker | RecoverySticker

export type StickerStyle = {
  /** Cartão escuro atrás do texto: lê melhor em fotos claras. */
  backdrop: boolean
}

export type StoryPosition = "top" | "middle" | "bottom"

/* Paleta da marca (logo final-raio). */
const INK = "#0D1117"
const PAPER = "#F4F6F8"
const LIME = "#C6F135"
const SKY = "#38BDF8"
const AMBER = "#FBBF24"
const CORAL = "#F87171"
const MUTED = "rgba(244, 246, 248, 0.74)"
const TRACK = "rgba(244, 246, 248, 0.22)"

export const STICKER_WIDTH = 1080
export const STICKER_HEIGHT = 440
export const STORY_WIDTH = 1080
export const STORY_HEIGHT = 1920

type Fonts = { display: string; sans: string }

/** Famílias que o next/font registrou (Space Grotesk e Geist), já carregadas. */
async function loadFonts(): Promise<Fonts> {
  const css = getComputedStyle(document.body)
  const display = css.getPropertyValue("--font-display").trim() || "sans-serif"
  const sans = css.getPropertyValue("--font-sans").trim() || "sans-serif"
  await Promise.all([
    document.fonts.load(`700 100px ${display}`),
    document.fonts.load(`500 100px ${display}`),
    document.fonts.load(`600 40px ${sans}`),
    document.fonts.load(`400 40px ${sans}`),
  ]).catch(() => undefined)
  return { display, sans }
}

function setSpacing(ctx: CanvasRenderingContext2D, px: number) {
  // letterSpacing no canvas: Chrome 99+, Safari 17+. Sem suporte, só fica sem espaçamento.
  if ("letterSpacing" in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${px}px`
}

/** Diminui a fonte até o texto caber na largura. */
function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, family: string, size: number, maxWidth: number, min: number) {
  let s = size
  ctx.font = `${weight} ${s}px ${family}`
  while (s > min && ctx.measureText(text).width > maxWidth) {
    s -= 2
    ctx.font = `${weight} ${s}px ${family}`
  }
  return s
}

/** "P" itálico com o raio, o mesmo desenho de components/app/brand.tsx (viewBox 100). */
function drawMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 100, size / 100)
  ctx.translate(11, -2)
  ctx.transform(1, 0, Math.tan((-9 * Math.PI) / 180), 1, 0, 0)
  ctx.fillStyle = PAPER
  ctx.beginPath()
  ctx.roundRect(20, 14, 18, 72, 3)
  ctx.fill()
  ctx.strokeStyle = PAPER
  ctx.lineWidth = 18
  ctx.stroke(new Path2D("M29 23 H56 A18 18 0 0 1 56 59 H29"))
  const bolt = new Path2D("M66 50 L47 78 H59 L51 98 L78 66 H65 L72 50 Z")
  ctx.strokeStyle = INK
  ctx.lineWidth = 3.5
  ctx.lineJoin = "round"
  ctx.stroke(bolt)
  ctx.fillStyle = LIME
  ctx.fill(bolt)
  ctx.restore()
}

/** Assinatura: símbolo + "PRIME ATLETA" + data. */
function drawSignature(ctx: CanvasRenderingContext2D, f: Fonts, x: number, y: number, dateLabel: string) {
  drawMark(ctx, x - 6, y - 34, 50)
  ctx.textBaseline = "middle"
  ctx.font = `700 30px ${f.display}`
  setSpacing(ctx, 3)
  ctx.fillStyle = PAPER
  ctx.fillText("PRIME", x + 46, y - 8)
  const w = ctx.measureText("PRIME ").width
  ctx.fillStyle = LIME
  ctx.fillText("ATLETA", x + 46 + w, y - 8)
  const brandEnd = x + 46 + w + ctx.measureText("ATLETA").width
  ctx.font = `500 24px ${f.sans}`
  setSpacing(ctx, 1)
  ctx.fillStyle = MUTED
  ctx.fillText(`· ${dateLabel}`, brandEnd + 14, y - 7)
  ctx.textBaseline = "alphabetic"
  setSpacing(ctx, 0)
}

function drawRing(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, width: number, pct: number, color: string) {
  ctx.lineWidth = width
  ctx.lineCap = "round"
  ctx.strokeStyle = TRACK
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.stroke()
  const p = Math.max(0, Math.min(1, pct))
  if (p > 0) {
    ctx.strokeStyle = color
    ctx.beginPath()
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p)
    ctx.stroke()
  }
}

function drawDrop(ctx: CanvasRenderingContext2D, cx: number, cy: number, h: number) {
  // Gota: ponta em cima, fundo redondo.
  const r = h * 0.36
  const top = cy - h / 2
  const base = cy + h / 2 - r
  ctx.fillStyle = PAPER
  ctx.beginPath()
  ctx.moveTo(cx, top)
  ctx.bezierCurveTo(cx + r * 0.35, top + h * 0.25, cx + r, base - r * 0.35, cx + r, base)
  ctx.arc(cx, base, r, 0, Math.PI)
  ctx.bezierCurveTo(cx - r, base - r * 0.35, cx - r * 0.35, top + h * 0.25, cx, top)
  ctx.fill()
}

function liters(ml: number) {
  return (Math.round(ml / 100) / 10).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

export function readinessColor(score: number) {
  if (score >= 55) return LIME
  if (score >= 40) return AMBER
  return CORAL
}

/* ------------------------------------------------------------------ */

const RING_CX = 215
const RING_CY = STICKER_HEIGHT / 2
const RING_R = 150
const TEXT_X = 425
const TEXT_W = STICKER_WIDTH - TEXT_X - 40

function drawWater(ctx: CanvasRenderingContext2D, f: Fonts, s: WaterSticker) {
  const reached = s.goalMl > 0 && s.totalMl >= s.goalMl
  const accent = reached ? LIME : SKY
  drawRing(ctx, RING_CX, RING_CY, RING_R, 30, s.goalMl ? s.totalMl / s.goalMl : 0, accent)
  drawDrop(ctx, RING_CX, RING_CY, 130)

  ctx.textAlign = "left"
  ctx.fillStyle = accent
  ctx.font = `600 30px ${f.sans}`
  setSpacing(ctx, 5)
  ctx.fillText(reached ? "META DE ÁGUA BATIDA" : "HIDRATAÇÃO DE HOJE", TEXT_X, 118)
  setSpacing(ctx, 0)

  // "3,2 L" grande; sem meta batida, "/ 3,5 L" ao lado.
  const big = liters(s.totalMl)
  ctx.fillStyle = PAPER
  setSpacing(ctx, -4)
  ctx.font = `700 150px ${f.display}`
  ctx.fillText(big, TEXT_X - 6, 252)
  const bigW = ctx.measureText(big).width
  setSpacing(ctx, 0)
  ctx.font = `500 56px ${f.display}`
  ctx.fillStyle = MUTED
  ctx.fillText(reached ? "L" : `/ ${liters(s.goalMl)} L`, TEXT_X + bigW + 4, 252)

  const sub = reached
    ? s.apparentC !== null
      ? `num dia de ${Math.round(s.apparentC)} °C`
      : s.reason
        ? `num ${s.reason}`
        : `meta de ${liters(s.goalMl)} L`
    : `faltam ${liters(Math.max(0, s.goalMl - s.totalMl))} L para a meta`
  ctx.fillStyle = PAPER
  fitFont(ctx, sub, 500, f.sans, 34, TEXT_W, 24)
  ctx.fillText(sub, TEXT_X, 306)

  drawSignature(ctx, f, TEXT_X, 372, s.dateLabel)
}

function drawRecovery(ctx: CanvasRenderingContext2D, f: Fonts, s: RecoverySticker) {
  const accent = readinessColor(s.score)
  drawRing(ctx, RING_CX, RING_CY, RING_R, 30, s.score / 100, accent)
  ctx.fillStyle = PAPER
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  setSpacing(ctx, -3)
  ctx.font = `700 120px ${f.display}`
  ctx.fillText(String(s.score), RING_CX, RING_CY + 6)
  setSpacing(ctx, 0)
  ctx.textBaseline = "alphabetic"
  ctx.textAlign = "left"

  ctx.fillStyle = accent
  ctx.font = `600 30px ${f.sans}`
  setSpacing(ctx, 5)
  ctx.fillText("PRONTIDÃO DE HOJE", TEXT_X, 118)
  setSpacing(ctx, 0)

  // Frase em até duas linhas, do maior tamanho que couber.
  ctx.fillStyle = PAPER
  const words = s.headline.split(" ")
  let lines = [s.headline]
  let size = fitFont(ctx, s.headline, 700, f.display, 68, TEXT_W, 56)
  if (ctx.measureText(s.headline).width > TEXT_W) {
    const mid = Math.ceil(words.length / 2)
    lines = [words.slice(0, mid).join(" "), words.slice(mid).join(" ")]
    size = Math.min(...lines.map((l) => fitFont(ctx, l, 700, f.display, 62, TEXT_W, 36)))
  }
  ctx.font = `700 ${size}px ${f.display}`
  setSpacing(ctx, -1)
  if (lines.length === 1) ctx.fillText(lines[0], TEXT_X - 2, 226)
  else lines.forEach((l, i) => ctx.fillText(l, TEXT_X - 2, 180 + i * (size + 6)))
  setSpacing(ctx, 0)

  const parts = [
    s.sleepMinutes !== null && `Sono ${sleep(s.sleepMinutes)}`,
    s.restingHr !== null && `FC repouso ${Math.round(s.restingHr)}`,
    s.hrv !== null && `VFC ${Math.round(s.hrv)} ms`,
  ].filter(Boolean) as string[]
  if (parts.length) {
    const sub = parts.join("  ·  ")
    ctx.fillStyle = MUTED
    fitFont(ctx, sub, 500, f.sans, 32, TEXT_W, 22)
    ctx.fillText(sub, TEXT_X, 306)
  }

  drawSignature(ctx, f, TEXT_X, 372, s.dateLabel)
}

function sleep(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`
}

/** Desenha o adesivo num canvas novo, 1080×440, fundo transparente. */
export async function renderSticker(sticker: Sticker, style: StickerStyle): Promise<HTMLCanvasElement> {
  const f = await loadFonts()
  const canvas = document.createElement("canvas")
  canvas.width = STICKER_WIDTH
  canvas.height = STICKER_HEIGHT
  const ctx = canvas.getContext("2d")!

  if (style.backdrop) {
    ctx.fillStyle = "rgba(13, 17, 23, 0.72)"
    ctx.beginPath()
    ctx.roundRect(8, 8, STICKER_WIDTH - 16, STICKER_HEIGHT - 16, 64)
    ctx.fill()
  } else {
    // Sem cartão, uma sombra suave segura a leitura em fotos claras.
    ctx.shadowColor = "rgba(0, 0, 0, 0.45)"
    ctx.shadowBlur = 22
  }

  if (sticker.kind === "water") drawWater(ctx, f, sticker)
  else drawRecovery(ctx, f, sticker)
  return canvas
}

/** Imagem 1080×1920 com a foto (cortada para preencher) e o adesivo por cima. */
export function composeStory(photo: CanvasImageSource & { width: number; height: number }, sticker: HTMLCanvasElement, position: StoryPosition) {
  const canvas = document.createElement("canvas")
  canvas.width = STORY_WIDTH
  canvas.height = STORY_HEIGHT
  const ctx = canvas.getContext("2d")!
  ctx.fillStyle = INK
  ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT)

  const scale = Math.max(STORY_WIDTH / photo.width, STORY_HEIGHT / photo.height)
  const w = photo.width * scale
  const h = photo.height * scale
  ctx.drawImage(photo, (STORY_WIDTH - w) / 2, (STORY_HEIGHT - h) / 2, w, h)

  // Adesivo a 88% da largura, longe das bordas onde o Instagram põe os botões.
  const sw = STORY_WIDTH * 0.88
  const sh = (sticker.height / sticker.width) * sw
  const y = position === "top" ? 250 : position === "middle" ? (STORY_HEIGHT - sh) / 2 : STORY_HEIGHT - sh - 300
  ctx.drawImage(sticker, (STORY_WIDTH - sw) / 2, y, sw, sh)
  return canvas
}

export function canvasToBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Não foi possível gerar a imagem."))), "image/png")
  )
}
