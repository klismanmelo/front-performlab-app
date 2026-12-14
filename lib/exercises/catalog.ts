/**
 * Catálogos fixos do banco de exercícios: músculos, equipamentos e tags.
 *
 * São listas controladas (o gerador de treino filtra por elas, nunca por
 * texto livre). `nameEn` casa com os nomes das bases abertas na importação
 * (free-exercise-db usa "hamstrings", "body only"...).
 *
 * Recebe o cliente do Prisma como parâmetro e não importa lib/db.ts, para o
 * seed e os scripts (fora do Next) poderem usar também.
 */
import type { BodyRegion, PrismaClient, TagGroup } from "../../generated/prisma/client"

export const muscles: { slug: string; name: string; nameEn?: string; region: BodyRegion }[] = [
  { slug: "pescoco", name: "Pescoço", nameEn: "neck", region: "NECK" },
  { slug: "trapezio", name: "Trapézio", nameEn: "traps", region: "UPPER_BACK" },
  { slug: "ombros", name: "Ombros (deltoides)", nameEn: "shoulders", region: "SHOULDER" },
  { slug: "manguito-rotador", name: "Manguito rotador", region: "SHOULDER" },
  { slug: "peitoral", name: "Peitoral", nameEn: "chest", region: "CHEST" },
  { slug: "biceps", name: "Bíceps", nameEn: "biceps", region: "ARM" },
  { slug: "triceps", name: "Tríceps", nameEn: "triceps", region: "ARM" },
  { slug: "antebraco", name: "Antebraço", nameEn: "forearms", region: "ARM" },
  { slug: "dorsais", name: "Dorsais (latíssimo)", nameEn: "lats", region: "UPPER_BACK" },
  { slug: "meio-das-costas", name: "Meio das costas (romboides)", nameEn: "middle back", region: "UPPER_BACK" },
  { slug: "lombar", name: "Lombar (eretores)", nameEn: "lower back", region: "LOWER_BACK" },
  { slug: "abdomen", name: "Abdômen", nameEn: "abdominals", region: "CORE" },
  { slug: "obliquos", name: "Oblíquos", region: "CORE" },
  { slug: "flexores-do-quadril", name: "Flexores do quadril (iliopsoas)", region: "HIP" },
  { slug: "gluteos", name: "Glúteos", nameEn: "glutes", region: "HIP" },
  { slug: "abdutores", name: "Abdutores (glúteo médio)", nameEn: "abductors", region: "HIP" },
  { slug: "adutores", name: "Adutores", nameEn: "adductors", region: "GROIN" },
  { slug: "quadriceps", name: "Quadríceps", nameEn: "quadriceps", region: "THIGH_FRONT" },
  { slug: "isquiotibiais", name: "Isquiotibiais", nameEn: "hamstrings", region: "THIGH_BACK" },
  { slug: "panturrilha", name: "Panturrilha", nameEn: "calves", region: "CALF" },
  { slug: "tibial-anterior", name: "Tibial anterior", region: "ANKLE_FOOT" },
]

export const equipment: { slug: string; name: string; nameEn?: string }[] = [
  { slug: "peso-corporal", name: "Peso corporal", nameEn: "body only" },
  { slug: "barra", name: "Barra", nameEn: "barbell" },
  { slug: "barra-w", name: "Barra W", nameEn: "e-z curl bar" },
  { slug: "halteres", name: "Halteres", nameEn: "dumbbell" },
  { slug: "kettlebell", name: "Kettlebell", nameEn: "kettlebells" },
  { slug: "polia", name: "Polia / cabo", nameEn: "cable" },
  { slug: "maquina", name: "Máquina", nameEn: "machine" },
  { slug: "elastico", name: "Elástico (superband)", nameEn: "bands" },
  { slug: "miniband", name: "Miniband" },
  { slug: "medicine-ball", name: "Medicine ball", nameEn: "medicine ball" },
  { slug: "bola-suica", name: "Bola suíça", nameEn: "exercise ball" },
  { slug: "rolo-liberacao", name: "Rolo de liberação", nameEn: "foam roll" },
  { slug: "banco", name: "Banco" },
  { slug: "barra-fixa", name: "Barra fixa" },
  { slug: "caixa-salto", name: "Caixa de salto" },
  { slug: "colete", name: "Colete de carga" },
  { slug: "cones", name: "Cones" },
  { slug: "escada-agilidade", name: "Escada de agilidade" },
  { slug: "bola-futebol", name: "Bola de futebol" },
  { slug: "corda", name: "Corda", nameEn: "jump rope" },
  { slug: "cordas-navais", name: "Cordas navais", nameEn: "battle ropes" },
]

export const tags: { slug: string; name: string; group: TagGroup }[] = [
  // Qualidade física
  { slug: "forca", name: "Força", group: "QUALITY" },
  { slug: "potencia", name: "Potência / explosão", group: "QUALITY" },
  { slug: "velocidade", name: "Velocidade", group: "QUALITY" },
  { slug: "resistencia", name: "Resistência", group: "QUALITY" },
  { slug: "hipertrofia", name: "Hipertrofia", group: "QUALITY" },
  { slug: "mobilidade", name: "Mobilidade", group: "QUALITY" },
  { slug: "estabilidade", name: "Estabilidade / core", group: "QUALITY" },
  { slug: "agilidade", name: "Agilidade / mudança de direção", group: "QUALITY" },
  // Finalidade
  { slug: "prevencao", name: "Prevenção de lesão", group: "PURPOSE" },
  { slug: "recuperacao", name: "Recuperação", group: "PURPOSE" },
  { slug: "aquecimento", name: "Aquecimento / ativação", group: "PURPOSE" },
  { slug: "desempenho", name: "Desempenho", group: "PURPOSE" },
  { slug: "reabilitacao", name: "Reabilitação (fase final)", group: "PURPOSE" },
  // Contexto do futebol (MD = dia de jogo)
  { slug: "md-minus-4", name: "Longe do jogo (MD-4)", group: "CONTEXT" },
  { slug: "md-minus-3", name: "MD-3", group: "CONTEXT" },
  { slug: "md-minus-1", name: "Véspera de jogo (MD-1)", group: "CONTEXT" },
  { slug: "md-plus-1", name: "Pós-jogo (MD+1)", group: "CONTEXT" },
  { slug: "pre-temporada", name: "Pré-temporada", group: "CONTEXT" },
  { slug: "temporada", name: "Temporada", group: "CONTEXT" },
  // Esporte
  { slug: "futebol", name: "Futebol", group: "SPORT" },
  { slug: "academia", name: "Academia", group: "SPORT" },
]

/**
 * Cria ou atualiza músculos, equipamentos e tags (pelo slug). Pode rodar
 * quantas vezes quiser; nunca apaga nada. Se todos os slugs já existem, não
 * faz nada (para mudar um nome, rode com `force`).
 */
export async function ensureExerciseTaxonomy(db: PrismaClient, { force = false } = {}) {
  // Atalho para a tela de boas-vindas: se os slugs já existem, não há o que fazer.
  const [mCount, eCount, tCount] = await Promise.all([
    db.muscle.count({ where: { slug: { in: muscles.map((m) => m.slug) } } }),
    db.equipment.count({ where: { slug: { in: equipment.map((e) => e.slug) } } }),
    db.tag.count({ where: { slug: { in: tags.map((t) => t.slug) } } }),
  ])
  if (mCount === muscles.length && eCount === equipment.length && tCount === tags.length && !force) return

  for (const m of muscles) {
    await db.muscle.upsert({ where: { slug: m.slug }, create: m, update: m })
  }
  for (const e of equipment) {
    await db.equipment.upsert({ where: { slug: e.slug }, create: e, update: e })
  }
  for (const t of tags) {
    await db.tag.upsert({ where: { slug: t.slug }, create: t, update: t })
  }
}

/** Mapas slug → id dos catálogos, para ligar exercícios a eles. */
export async function loadTaxonomyIds(db: PrismaClient) {
  const [m, e, t] = await Promise.all([
    db.muscle.findMany({ select: { id: true, slug: true, nameEn: true } }),
    db.equipment.findMany({ select: { id: true, slug: true, nameEn: true } }),
    db.tag.findMany({ select: { id: true, slug: true } }),
  ])
  return {
    muscleBySlug: new Map(m.map((x) => [x.slug, x.id])),
    muscleByEn: new Map(m.filter((x) => x.nameEn).map((x) => [x.nameEn!, x.id])),
    equipmentBySlug: new Map(e.map((x) => [x.slug, x.id])),
    equipmentByEn: new Map(e.filter((x) => x.nameEn).map((x) => [x.nameEn!, x.id])),
    tagBySlug: new Map(t.map((x) => [x.slug, x.id])),
  }
}
