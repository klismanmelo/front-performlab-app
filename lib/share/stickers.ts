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

export type SleepSticker = {
  kind: "sleep"
  /** "Última noite" ou "Noite de 12/12". */
  label: string
  sleepMinutes: number
  /** Meta de sono em minutos (o anel mostra quanto dela foi dormido). */
  targetMinutes: number
  efficiency: number | null
  bedtime: string | null
  wake: string | null
  /** Minutos por estágio (null quando o relógio não mediu). */
  stages: { deep: number | null; core: number | null; rem: number | null; awake: number | null }
  /** Noite ruim: menos de 6h ou eficiência baixa. */
  poor: boolean
  dateLabel: string
}

/** Resumo de um treino registrado (lib/services/share.ts monta). */
export type WorkoutSticker = {
  kind: "workout"
  /** "watch": treino só do Apple Watch que não é futebol (corrida, funcional...). */
  sport: "gym" | "football" | "watch"
  title: string
  durationMin: number | null
  rpe: number | null
  /** Sensação térmica durante a sessão, se o clima foi guardado. */
  apparentC: number | null
  dateLabel: string
  /* Musculação */
  volumeKg: number
  sets: number
  /** Exercícios principais (até 4), com a melhor série e o selo de PR. */
  rows: { name: string; detail: string; pr: boolean }[]
  /* Futebol e treinos do Apple Watch */
  distanceKm: number | null
  avgHr: number | null
  maxHr: number | null
  kcal: number | null
}

export type Sticker = WaterSticker | RecoverySticker | SleepSticker | WorkoutSticker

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
/* Estágios do sono: as mesmas cores do card de Sono (--chart-2/4/1/5). */
const STAGE_COLORS = { deep: "#4A91F8", core: "#68D36F", rem: "#C6F135", awake: "#F54748" } as const
const STAGE_LABELS = { deep: "Profundo", core: "Leve", rem: "REM", awake: "Acordado" } as const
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

/** Lua crescente no meio do anel (recortada num canvas à parte, para não furar o fundo). */
function drawMoon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  const size = Math.ceil(r * 2 + 4)
  const moon = document.createElement("canvas")
  moon.width = size
  moon.height = size
  const m = moon.getContext("2d")!
  m.fillStyle = PAPER
  m.beginPath()
  m.arc(size / 2, size / 2, r, 0, Math.PI * 2)
  m.fill()
  m.globalCompositeOperation = "destination-out"
  m.beginPath()
  m.arc(size / 2 + r * 0.55, size / 2 - r * 0.38, r * 0.86, 0, Math.PI * 2)
  m.fill()
  ctx.drawImage(moon, cx - size / 2, cy - size / 2)
}

function drawSleep(ctx: CanvasRenderingContext2D, f: Fonts, s: SleepSticker) {
  const accent = s.poor ? AMBER : LIME
  drawRing(ctx, RING_CX, RING_CY, RING_R, 30, s.sleepMinutes / s.targetMinutes, accent)
  drawMoon(ctx, RING_CX - 6, RING_CY + 6, 62)

  ctx.textAlign = "left"
  ctx.fillStyle = accent
  ctx.font = `600 30px ${f.sans}`
  setSpacing(ctx, 5)
  const label = s.label.toUpperCase()
  ctx.fillText(label, TEXT_X, 104)
  if (s.bedtime && s.wake) {
    const w = ctx.measureText(label).width
    ctx.fillStyle = MUTED
    setSpacing(ctx, 1)
    ctx.font = `500 28px ${f.sans}`
    ctx.fillText(`  ${s.bedtime} → ${s.wake}`, TEXT_X + w, 104)
  }
  setSpacing(ctx, 0)

  ctx.fillStyle = PAPER
  setSpacing(ctx, -4)
  ctx.font = `700 140px ${f.display}`
  const h = Math.floor(s.sleepMinutes / 60)
  const m = Math.round(s.sleepMinutes % 60)
  // "7h40": a letra "h" menor, como unidade.
  ctx.fillText(String(h), TEXT_X - 6, 228)
  let x = TEXT_X - 6 + ctx.measureText(String(h)).width + 4
  setSpacing(ctx, 0)
  ctx.font = `500 64px ${f.display}`
  ctx.fillStyle = MUTED
  ctx.fillText("h", x, 228)
  x += ctx.measureText("h").width + 6
  if (m) {
    ctx.fillStyle = PAPER
    setSpacing(ctx, -4)
    ctx.font = `700 140px ${f.display}`
    ctx.fillText(String(m).padStart(2, "0"), x, 228)
    x += ctx.measureText(String(m).padStart(2, "0")).width + 6
    setSpacing(ctx, 0)
  }
  if (s.efficiency !== null) {
    ctx.font = `500 32px ${f.sans}`
    ctx.fillStyle = MUTED
    ctx.fillText(`${Math.floor(s.efficiency)}% eficiência`, x + 14, 226)
  }

  // Barra dos estágios + legenda com os dois que mais importam (profundo e REM).
  const keys = (["deep", "core", "rem", "awake"] as const).filter((k) => (s.stages[k] ?? 0) > 0)
  const total = keys.reduce((a, k) => a + (s.stages[k] ?? 0), 0)
  if (total > 0) {
    const barY = 258
    const barW = TEXT_W
    ctx.save()
    ctx.shadowColor = "transparent"
    ctx.beginPath()
    ctx.roundRect(TEXT_X, barY, barW, 18, 9)
    ctx.clip()
    let bx = TEXT_X
    for (const k of keys) {
      const w = ((s.stages[k] ?? 0) / total) * barW
      ctx.fillStyle = STAGE_COLORS[k]
      ctx.fillRect(bx, barY, w + 0.5, 18)
      bx += w
    }
    ctx.restore()

    const legend = (["deep", "rem"] as const).filter((k) => (s.stages[k] ?? 0) > 0)
    let lx = TEXT_X
    ctx.font = `500 28px ${f.sans}`
    for (const k of legend) {
      ctx.fillStyle = STAGE_COLORS[k]
      ctx.beginPath()
      ctx.arc(lx + 8, 312, 8, 0, Math.PI * 2)
      ctx.fill()
      const t = `${STAGE_LABELS[k]} ${sleep(s.stages[k]!)}`
      ctx.fillStyle = PAPER
      ctx.fillText(t, lx + 26, 322)
      lx += 26 + ctx.measureText(t).width + 34
    }
  } else {
    ctx.fillStyle = MUTED
    ctx.font = `500 30px ${f.sans}`
    ctx.fillText(`meta de ${sleep(s.targetMinutes)} por noite`, TEXT_X, 300)
  }

  drawSignature(ctx, f, TEXT_X, 384, s.dateLabel)
}

/* ----------------------------- Treino ----------------------------- */

const W_PAD = 56
const W_ROW_H = 76

type Stat = { label: string; value: string; unit?: string }

/** Número grande do adesivo do treino. */
function workoutHero(s: WorkoutSticker): Stat {
  if (s.sport === "gym" && s.volumeKg > 0) return { label: "Volume total", value: s.volumeKg.toLocaleString("pt-BR"), unit: "kg" }
  if (s.sport !== "gym" && s.distanceKm) {
    return { label: "Distância", value: s.distanceKm.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }), unit: "km" }
  }
  if (s.durationMin) return { label: s.sport === "football" ? "Em campo" : "Tempo", value: String(s.durationMin), unit: "min" }
  if (s.sport === "gym" && s.sets) return { label: "Séries", value: String(s.sets) }
  if (s.rpe) return { label: "Esforço", value: String(s.rpe), unit: "/10" }
  return { label: s.sport === "football" ? "Jogo" : "Treino", value: "Feito", unit: "✓" }
}

/** Números menores do rodapé (até 4, sem repetir o grande). */
function workoutStats(s: WorkoutSticker, hero: Stat): Stat[] {
  const out: Stat[] = []
  if (s.durationMin && hero.unit !== "min") out.push({ label: "Tempo", value: String(s.durationMin), unit: "min" })
  if (s.sport === "gym") {
    if (s.sets && hero.label !== "Séries") out.push({ label: "Séries", value: String(s.sets) })
  } else {
    if (s.avgHr) out.push({ label: "FC média", value: String(s.avgHr), unit: "bpm" })
    if (s.maxHr) out.push({ label: "FC máx", value: String(s.maxHr), unit: "bpm" })
  }
  if (s.rpe && hero.label !== "Esforço") out.push({ label: "Esforço", value: String(s.rpe), unit: "/10" })
  if (s.sport !== "gym" && s.kcal) out.push({ label: "Calorias", value: String(s.kcal), unit: "kcal" })
  if (s.apparentC !== null) out.push({ label: "Sensação", value: String(Math.round(s.apparentC)), unit: "°C" })
  return out.slice(0, 4)
}

function workoutHeight(s: WorkoutSticker) {
  const rows = s.sport === "gym" ? s.rows.length : 0
  const stats = workoutStats(s, workoutHero(s)).length
  return 330 + (rows ? rows * W_ROW_H + 24 : 0) + (stats ? 130 : 0) + 110
}

function drawWorkout(ctx: CanvasRenderingContext2D, f: Fonts, s: WorkoutSticker) {
  const right = STICKER_WIDTH - W_PAD
  ctx.textAlign = "left"

  // Selo inclinado com o nome do treino (o mesmo ângulo do "P" do logo).
  const chipText = `${s.sport === "football" ? "⚽ " : ""}${s.title}`.toUpperCase()
  const chipFont = fitFont(ctx, chipText, 700, f.display, 34, right - W_PAD - 40, 22)
  setSpacing(ctx, 3)
  ctx.font = `700 ${chipFont}px ${f.display}`
  const chipW = ctx.measureText(chipText).width + 44
  ctx.save()
  ctx.shadowColor = "transparent"
  ctx.translate(W_PAD + 8, 48)
  ctx.transform(1, 0, Math.tan((-9 * Math.PI) / 180), 1, 0, 0)
  ctx.fillStyle = LIME
  ctx.beginPath()
  ctx.roundRect(0, 0, chipW, 64, 6)
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = INK
  ctx.textBaseline = "middle"
  ctx.save()
  ctx.shadowColor = "transparent"
  ctx.fillText(chipText, W_PAD + 22, 82)
  ctx.restore()
  ctx.textBaseline = "alphabetic"
  setSpacing(ctx, 0)

  // Número grande.
  const hero = workoutHero(s)
  ctx.fillStyle = MUTED
  ctx.font = `600 28px ${f.sans}`
  setSpacing(ctx, 5)
  ctx.fillText(hero.label.toUpperCase(), W_PAD, 176)
  setSpacing(ctx, -5)
  ctx.fillStyle = PAPER
  ctx.font = `700 150px ${f.display}`
  ctx.fillText(hero.value, W_PAD - 6, 300)
  const heroW = ctx.measureText(hero.value).width
  setSpacing(ctx, 0)
  if (hero.unit) {
    ctx.fillStyle = MUTED
    ctx.font = `500 60px ${f.display}`
    ctx.fillText(hero.unit, W_PAD + heroW + 6, 300)
  }

  let y = 330
  // Exercícios: nome à esquerda (com o selo PR), melhor série à direita.
  if (s.sport === "gym" && s.rows.length) {
    y += 8
    for (const row of s.rows) {
      ctx.strokeStyle = "rgba(244, 246, 248, 0.2)"
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(W_PAD, y)
      ctx.lineTo(right, y)
      ctx.stroke()

      const base = y + 50
      ctx.font = `700 38px ${f.display}`
      const detailW = ctx.measureText(row.detail).width
      ctx.fillStyle = PAPER
      ctx.textAlign = "right"
      ctx.fillText(row.detail, right, base)
      ctx.textAlign = "left"

      const prW = row.pr ? 76 : 0
      const nameMax = right - W_PAD - detailW - prW - 30
      fitFont(ctx, row.name, 500, f.sans, 34, nameMax, 22)
      let name = row.name
      while (ctx.measureText(name).width > nameMax && name.length > 4) name = `${name.slice(0, -2)}…`
      ctx.fillStyle = PAPER
      ctx.fillText(name, W_PAD, base)
      if (row.pr) {
        const x = W_PAD + ctx.measureText(name).width + 14
        ctx.save()
        ctx.shadowColor = "transparent"
        ctx.fillStyle = LIME
        ctx.beginPath()
        ctx.roundRect(x, base - 30, 62, 36, 6)
        ctx.fill()
        ctx.fillStyle = INK
        ctx.font = `700 22px ${f.display}`
        setSpacing(ctx, 2)
        ctx.textAlign = "center"
        ctx.fillText("PR", x + 32, base - 4)
        ctx.textAlign = "left"
        setSpacing(ctx, 0)
        ctx.restore()
      }
      y += W_ROW_H
    }
    ctx.strokeStyle = "rgba(244, 246, 248, 0.2)"
    ctx.beginPath()
    ctx.moveTo(W_PAD, y)
    ctx.lineTo(right, y)
    ctx.stroke()
    y += 16
  }

  // Rodapé de números.
  const stats = workoutStats(s, hero)
  if (stats.length) {
    const colW = (right - W_PAD) / 4
    stats.forEach((st, i) => {
      const x = W_PAD + i * colW
      ctx.fillStyle = MUTED
      ctx.font = `600 24px ${f.sans}`
      setSpacing(ctx, 4)
      ctx.fillText(st.label.toUpperCase(), x, y + 50)
      setSpacing(ctx, -1)
      ctx.fillStyle = PAPER
      ctx.font = `700 56px ${f.display}`
      ctx.fillText(st.value, x, y + 112)
      const w = ctx.measureText(st.value).width
      setSpacing(ctx, 0)
      if (st.unit) {
        ctx.fillStyle = MUTED
        ctx.font = `500 26px ${f.display}`
        ctx.fillText(st.unit, x + w + 6, y + 112)
      }
    })
    y += 130
  }

  drawSignature(ctx, f, W_PAD, y + 66, s.dateLabel)
}

function sleep(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`
}

/** Desenha o adesivo num canvas novo, 1080 de largura, fundo transparente. */
export async function renderSticker(sticker: Sticker, style: StickerStyle): Promise<HTMLCanvasElement> {
  const f = await loadFonts()
  const canvas = document.createElement("canvas")
  canvas.width = STICKER_WIDTH
  canvas.height = sticker.kind === "workout" ? workoutHeight(sticker) : STICKER_HEIGHT
  const ctx = canvas.getContext("2d")!

  if (style.backdrop) {
    ctx.fillStyle = "rgba(13, 17, 23, 0.72)"
    ctx.beginPath()
    ctx.roundRect(8, 8, canvas.width - 16, canvas.height - 16, 64)
    ctx.fill()
  } else {
    // Sem cartão, uma sombra suave segura a leitura em fotos claras.
    ctx.shadowColor = "rgba(0, 0, 0, 0.45)"
    ctx.shadowBlur = 22
  }

  if (sticker.kind === "water") drawWater(ctx, f, sticker)
  else if (sticker.kind === "sleep") drawSleep(ctx, f, sticker)
  else if (sticker.kind === "workout") drawWorkout(ctx, f, sticker)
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
