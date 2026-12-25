/**
 * Gera todos os arquivos da marca a partir do desenho em lib/brand-mark.ts:
 * public/logo (SVG), o ícone do site (favicon.ico, icon.svg, apple-icon) e os
 * ícones do app instalado. Rode de novo sempre que o símbolo ou as cores
 * mudarem.
 *
 *   npx tsx scripts/brand-assets.mts                 # atualiza o repositório
 *   npx tsx scripts/brand-assets.mts --png pasta     # e exporta tudo em PNG
 *   npx tsx scripts/brand-assets.mts --ios           # e o ícone do app do iPhone
 *
 * O `sharp` já vem com o Next. As palavras são curvas da Space Grotesk 700,
 * para o logo não depender de fonte instalada.
 */
import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import sharp from "sharp"

import { MARK_A, MARK_PRIME } from "../lib/brand-mark"

/* ---------------------------------- Cores --------------------------------- */

const INK = "#0B0F10"
const PAPER = "#F4F7F5"
const LIME = "#C6F135"
/** O lima some no branco: em fundo claro o traço usa este verde. */
const LEAF = "#5F8A00"

/** main = A e PRIME; accent = traço e ATLETA. */
type Ink = { main: string; accent: string }

const INKS: Record<string, Ink> = {
  escuro: { main: PAPER, accent: LIME },
  claro: { main: INK, accent: LEAF },
  branco: { main: "#FFFFFF", accent: "#FFFFFF" },
  preto: { main: "#000000", accent: "#000000" },
}

/* --------------------------------- Desenho -------------------------------- */

/** Palavras empilhadas: linha de base em y = 0. PRIME 139,7 × 32; ATLETA 113,4 × 14,9. */
const PRIME =
  "M1.72 0H10.66V-9.67H15.32C22.97 -9.67 27.76 -13.99 27.76 -20.84C27.76 -27.69 22.97 -32.01 15.32 -32.01H1.72V0ZM10.66 -17.02V-24.66H14.65C17.34 -24.66 19.04 -23.18 19.04 -20.84C19.04 -18.5 17.34 -17.02 14.65 -17.02H10.66ZM31.23 0H40.17V-10.01H44.16L48.95 0H58.26L52.39 -11.95C55.51 -13.79 57.27 -16.87 57.27 -20.84C57.27 -27.69 52.48 -32.01 44.83 -32.01H31.23V0ZM40.17 -16.93V-24.75H44.16C46.85 -24.75 48.54 -23.18 48.54 -20.84C48.54 -18.5 46.85 -16.93 44.16 -16.93H40.17ZM70.45 -32.01H61.51V0H70.45V-32.01ZM74.89 0H83.65V-12.38C83.65 -14.44 83.48 -18.54 83.37 -22.49C84.4 -18.58 85.48 -14.54 86.14 -12.38L89.93 0H97.14L100.86 -12.38C101.53 -14.63 102.64 -18.86 103.65 -22.88C103.57 -18.82 103.38 -14.52 103.38 -12.38V0H112.14V-32.01H98.76L95.92 -22C95.3 -19.83 94.35 -16.11 93.54 -12.83C92.72 -16.11 91.75 -19.83 91.13 -22L88.25 -32.01H74.89V0ZM116.58 0H141.37V-7.56H125.52V-12.33H140.15V-19.64H125.52V-24.45H141.37V-32.01H116.58V0Z"
const ATLETA =
  "M0.13 0H2.97L4.19 -3.56H9.98L11.17 0H14.08L8.78 -14.91H5.46L0.13 0ZM4.93 -5.74 5.66 -7.84C6.11 -9.21 6.56 -10.64 7.12 -12.52C7.68 -10.64 8.12 -9.21 8.56 -7.84L9.26 -5.74H4.93ZM21.87 -12.62H26.52V0H29.17V-12.62H33.8V-14.91H21.87V-12.62ZM42.71 0H52.27V-2.29H45.35V-14.91H42.71V0ZM61.18 0H71.54V-2.29H63.82V-6.45H70.96V-8.7H63.82V-12.62H71.54V-14.91H61.18V0ZM79.87 -12.62H84.51V0H87.17V-12.62H91.79V-14.91H79.87V-12.62ZM99.59 0H102.43L103.66 -3.56H109.44L110.63 0H113.55L108.24 -14.91H104.92L99.59 0ZM104.4 -5.74 105.12 -7.84C105.57 -9.21 106.02 -10.64 106.58 -12.52C107.14 -10.64 107.58 -9.21 108.02 -7.84L108.72 -5.74H104.4Z"
/** Uma linha só: as duas palavras com 30,9 de altura, já na posição. */
const LINE_PRIME =
  "M2.92 0V-30.94H15.65Q18.56 -30.94 20.8 -29.77Q23.03 -28.6 24.29 -26.48Q25.55 -24.35 25.55 -21.44V-20.82Q25.55 -17.95 24.24 -15.8Q22.94 -13.66 20.71 -12.49Q18.48 -11.32 15.65 -11.32H8.75V0ZM8.75 -16.62H15.07Q17.15 -16.62 18.43 -17.77Q19.71 -18.92 19.71 -20.91V-21.35Q19.71 -23.34 18.43 -24.49Q17.15 -25.64 15.07 -25.64H8.75ZM28.73 0V-30.94H42.17Q45.08 -30.94 47.25 -29.92Q49.42 -28.91 50.61 -27.05Q51.8 -25.19 51.8 -22.67V-22.14Q51.8 -19.36 50.48 -17.64Q49.15 -15.91 47.21 -15.12V-14.32Q48.97 -14.23 49.95 -13.11Q50.92 -11.98 50.92 -10.12V0H45.08V-9.28Q45.08 -10.34 44.53 -11.01Q43.98 -11.67 42.7 -11.67H34.56V0ZM34.56 -16.97H41.55Q43.63 -16.97 44.8 -18.1Q45.97 -19.23 45.97 -21.08V-21.53Q45.97 -23.38 44.82 -24.51Q43.67 -25.64 41.55 -25.64H34.56ZM55.78 0V-30.94H61.61V0ZM66.57 0V-30.94H77.39L82.74 -3.98H83.54L88.89 -30.94H99.72V0H94.06V-26.65H93.26L87.96 0H78.32L73.02 -26.65H72.22V0ZM104.67 0V-30.94H124.56V-25.64H110.5V-18.25H123.32V-12.95H110.5V-5.3H124.82V0Z"
const LINE_ATLETA =
  "M135.87 0 144 -30.94H154.17L162.3 0H156.29L154.61 -6.81H143.56L141.88 0ZM144.93 -12.2H153.24L149.48 -27.27H148.69ZM172.29 0V-25.64H163.27V-30.94H187.14V-25.64H178.13V0ZM190.24 0V-30.94H196.07V-5.3H210.22V0ZM213.31 0V-30.94H233.2V-25.64H219.14V-18.25H231.96V-12.95H219.14V-5.3H233.46V0ZM244.07 0V-25.64H235.06V-30.94H258.92V-25.64H249.91V0ZM259.9 0 268.03 -30.94H278.19L286.33 0H280.32L278.64 -6.81H267.59L265.91 0ZM268.96 -12.2H277.27L273.51 -27.27H272.71Z"

const mark = (ink: Ink, x: number, y: number, scale: number) =>
  `<g transform="translate(${x} ${y}) scale(${scale})"><path d="${MARK_A}" fill="${ink.main}"/><path d="${MARK_PRIME}" fill="${ink.accent}"/></g>`

const word = (d: string, fill: string, x: number, y: number) =>
  `<path transform="translate(${x} ${y})" d="${d}" fill="${fill}"/>`

const svg = (w: number, h: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Prime Atleta">${body}</svg>\n`

/** O símbolo ocupa y 14 a 86 da caixa de 100, então a margem fica igual em volta. */
const LOGOS: Record<string, (ink: Ink) => string> = {
  // Principal: o símbolo e o nome em duas linhas.
  horizontal: (ink) =>
    svg(274, 100, mark(ink, 8, 8, 0.84) + word(PRIME, ink.main, 108, 52) + word(ATLETA, ink.accent, 110, 80)),
  // Para faixas estreitas: topo de site, rodapé, assinatura.
  linha: (ink) =>
    svg(370, 60, mark(ink, 6, 3, 0.54) + word(LINE_PRIME, ink.main, 68, 45.4) + word(LINE_ATLETA, ink.accent, 68, 45.4)),
  // Para espaços quadrados ou altos: camisa, story, abertura.
  vertical: (ink) =>
    svg(200, 200, mark(ink, 39.5, 3, 1.2) + word(PRIME, ink.main, 28.5, 154) + word(ATLETA, ink.accent, 43.2, 182)),
  "icone-transparente": (ink) => svg(100, 100, mark(ink, 0, 0, 1)),
}

/** Símbolo no fundo da marca. `scale` 0,72 é o padrão dos ícones. */
const icon = (scale: number, radius = 0) => {
  const offset = Number(((100 - 100 * scale) / 2).toFixed(2))
  return svg(
    100,
    100,
    `<rect width="100" height="100"${radius ? ` rx="${radius}"` : ""} fill="${INK}"/>` + mark(INKS.escuro, offset, offset, scale)
  )
}

/* --------------------------------- Arquivos ------------------------------- */

const png = (source: string, width: number) => {
  const own = Number(source.match(/width="([\d.]+)"/)![1])
  return sharp(Buffer.from(source), { density: Math.min(2400, (72 * width) / own) })
    .resize({ width })
    .png()
    .toBuffer()
}

/** O .ico é só um índice seguido dos PNGs. */
function ico(images: { size: number; data: Buffer }[]) {
  const head = Buffer.alloc(6 + 16 * images.length)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(images.length, 4)
  let offset = head.length
  images.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i
    head.writeUInt8(size, at)
    head.writeUInt8(size, at + 1)
    head.writeUInt16LE(1, at + 4)
    head.writeUInt16LE(32, at + 6)
    head.writeUInt32LE(data.length, at + 8)
    head.writeUInt32LE(offset, at + 12)
    offset += data.length
  })
  return Buffer.concat([head, ...images.map((i) => i.data)])
}

const root = path.join(import.meta.dirname, "..")
const save = async (file: string, data: string | Buffer) => {
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, data)
  console.log(path.relative(root, file))
}

const args = process.argv.slice(2)
const pngDir = args.includes("--png") ? args[args.indexOf("--png") + 1] : null
if (args.includes("--png") && !pngDir) throw new Error("Diga a pasta: --png pasta")

const logo = (name: string) => path.join(root, "public/logo", `prime-atleta-${name}.svg`)

for (const [shape, draw] of Object.entries(LOGOS)) {
  for (const [name, ink] of Object.entries(INKS)) {
    const source = draw(ink)
    await save(logo(`${shape}-${name}`), source)
    if (pngDir) {
      await save(path.join(pngDir, "svg", `prime-atleta-${shape}-${name}.svg`), source)
      const width = shape === "horizontal" || shape === "linha" ? 2400 : 2000
      await save(path.join(pngDir, "png", `prime-atleta-${shape}-${name}.png`), await png(source, width))
    }
  }
}
await save(logo("icone-com-fundo"), icon(0.72))

// O favicon usa o símbolo maior: em 16 px a margem do ícone normal o apagaria.
const favicon = icon(0.86, 18)
await save(
  path.join(root, "app/favicon.ico"),
  ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(favicon, size) }))))
)
await save(path.join(root, "app/icon.svg"), icon(0.72, 22))
await save(path.join(root, "app/apple-icon.png"), await png(icon(0.72), 180))
for (const size of [192, 512]) {
  await save(path.join(root, `public/icons/icon-${size}.png`), await png(icon(0.72, 22), size))
}
// O Android recorta este em círculo, gota ou quadrado: o símbolo fica na área segura.
await save(path.join(root, "public/icons/icon-maskable-512.png"), await png(icon(0.6), 512))

if (args.includes("--ios")) {
  const file = "ios/PrimeAtletaSync/Assets.xcassets/AppIcon.appiconset/icon-1024.png"
  // A App Store recusa ícone com transparência.
  await save(path.join(root, file), await sharp(await png(icon(0.72), 1024)).removeAlpha().png().toBuffer())
}

if (pngDir) {
  // Redes sociais recortam o avatar em círculo.
  await save(path.join(pngDir, "avatar", "prime-atleta-avatar-1024.png"), await png(icon(0.6), 1024))
  await save(path.join(pngDir, "icone", "prime-atleta-icone-app-1024.png"), await png(icon(0.72), 1024))
  await save(path.join(pngDir, "icone", "prime-atleta-favicon.ico"), ico([{ size: 48, data: await png(favicon, 48) }]))
}
