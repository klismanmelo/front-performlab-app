import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

/** Telas do app. A divulgação (/conheca), o resumo animado e o botão do Google têm desenho próprio. */
const outside = /^(app\/conheca|components\/(ui|landing|resumo)\/|components\/auth\/google-button)/

const files = ["app", "components"]
  .flatMap((dir) => readdirSync(dir, { recursive: true, encoding: "utf8" }).map((f) => join(dir, f).replaceAll("\\", "/")))
  .filter((f) => f.endsWith(".tsx") && !outside.test(f))

function offenders(pattern: RegExp) {
  return files.flatMap((file) =>
    readFileSync(file, "utf8")
      .split("\n")
      .flatMap((line, i) => (pattern.test(line) ? [`${file}:${i + 1} ${line.trim().slice(0, 120)}`] : []))
  )
}

test("as telas usam as cores dos tokens, sem código de cor nem paleta do Tailwind", () => {
  assert.deepEqual(offenders(/-\[#|\b(?:bg|text|border|ring|fill|stroke)-(?:zinc|slate|gray|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|pink|rose)-\d/), [])
})

test("botão e campo não têm a altura refeita na tela: a variação vive no componente", () => {
  assert.deepEqual(offenders(/<(?:Button|ButtonLink|Input|NativeSelect)\b[^>]*className="[^"]*(?<![\w-])h-\d/), [])
})

test("link com cara de botão é ButtonLink", () => {
  assert.deepEqual(offenders(/<Button\b[^>]*render=\{<Link/), [])
})

/** Os únicos lugares que desenham um botão do zero: são eles os componentes. */
const buttonOwners = /^components\/(app\/(action-row|sidebar-item)|agua\/water-logger)\.tsx:/

test("botão nas telas é Button, ActionRow ou SidebarButton", () => {
  assert.deepEqual(offenders(/<button\b/).filter((line) => !buttonOwners.test(line)), [])
})
