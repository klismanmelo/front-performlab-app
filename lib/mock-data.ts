/**
 * Dados ilustrativos usados nas telas estáticas.
 * Quando o banco (Prisma) e a integração com Strava/Apple Watch entrarem,
 * estas constantes serão trocadas por consultas, mantendo os mesmos formatos.
 */

export type Trend = "up" | "down" | "flat"

export const athlete = {
  name: "[SEU NOME]",
  initials: "EU",
  bio: "Futebol society/campo + academia · Objetivo: render mais no jogo e manter a estética",
  age: "—",
  heightCm: "—",
  position: "—",
  foot: "—",
  equipment: [
    "Apple Watch Series 7",
    "Colete 10 kg",
    "Minibands",
    "Academia completa",
    "Strava conectado",
  ],
  injuries: "Nenhuma registrada",
}

export const today = {
  dateLabel: "Sexta, 11 de dezembro",
  shortDate: "Sexta, 11/12",
  weekLabel: "Semana 1 de 4",
  greeting: "Bom dia, atleta",
  sync: "Sincronizado com Strava e Apple Watch · há 2 h",
}

export const readiness = {
  score: 78,
  headline: "Pronto para treinar pesado",
  details: [
    "HRV 58 ms (+4)",
    "FC repouso 54 bpm",
    "Sono 7h20",
    "Dor muscular 2/10",
  ],
}

export const loadRatio = {
  value: "1,12",
  zone: "Zona ideal (0,8–1,3)",
}

export const weekSessions = { done: 4, planned: 6 }

export type StatCard = {
  label: string
  value: string
  unit?: string
  hint: string
  trend?: Trend
}

export const dashboardStats: StatCard[] = [
  {
    label: "Volume academia (7d)",
    value: "18.420",
    unit: "kg",
    hint: "6% vs semana anterior",
    trend: "up",
  },
  {
    label: "Futebol (7d)",
    value: "2",
    unit: "jogos",
    hint: "14,8 km · 31 sprints",
  },
  {
    label: "Peso em jejum",
    value: "78,4",
    unit: "kg",
    hint: "Estável (±0,3 kg / 4 sem)",
  },
  {
    label: "Agachamento (1RM est.)",
    value: "117",
    unit: "kg",
    hint: "5 kg em 4 semanas",
    trend: "up",
  },
]

/** Carga = duração (min) × esforço percebido (RPE 1–10) */
export const weeklyLoad = [
  { week: "S-7", academia: 530, futebol: 150 },
  { week: "S-6", academia: 590, futebol: 170 },
  { week: "S-5", academia: 640, futebol: 200 },
  { week: "S-4", academia: 520, futebol: 160 },
  { week: "S-3", academia: 650, futebol: 250 },
  { week: "S-2", academia: 680, futebol: 260 },
  { week: "S-1", academia: 700, futebol: 290 },
  { week: "Atual", academia: 720, futebol: 300 },
]

export type PlanDay = {
  day: string
  title: string
  done?: boolean
  today?: boolean
}

export const weekPlan: PlanDay[] = [
  { day: "Seg", title: "Treino A · inferiores + core", done: true },
  { day: "Ter", title: "Campo · técnica + intervalado", done: true },
  { day: "Qua", title: "Treino B · superiores", done: true },
  { day: "Qui", title: "Jogo", done: true },
  { day: "Sex", title: "Treino C · potência", today: true },
  { day: "Sáb", title: "Jogo" },
  { day: "Dom", title: "Descanso ativo · caminhada" },
]

export type SessionKind = "academia" | "futebol"

export type RecentSession = {
  date: string
  title: string
  kind: SessionKind
  durationMin: number
  rpe: number
  highlight: string
}

export const recentSessions: RecentSession[] = [
  {
    date: "Qui, 10/12",
    title: "Jogo · society",
    kind: "futebol",
    durationMin: 72,
    rpe: 8,
    highlight: "7,6 km · 17 sprints",
  },
  {
    date: "Qua, 09/12",
    title: "Treino B · superiores",
    kind: "academia",
    durationMin: 64,
    rpe: 7,
    highlight: "Supino incl. 4×8 · 30 kg",
  },
  {
    date: "Ter, 08/12",
    title: "Campo · técnica + intervalado",
    kind: "futebol",
    durationMin: 48,
    rpe: 7,
    highlight: "8×30 s · FC máx 182",
  },
  {
    date: "Seg, 07/12",
    title: "Treino A · inferiores + core",
    kind: "academia",
    durationMin: 70,
    rpe: 8,
    highlight: "Agachamento 4×5 · 100 kg",
  },
]

/* ---------------------------- Registrar treino ---------------------------- */

export type SetField = "reps" | "load" | "time" | "side"

export type PlannedExercise = {
  id: string
  name: string
  target: string
  last: string
  /** Rótulos das duas colunas editáveis */
  columns: [string, string]
  /** Valores iniciais de cada série: [coluna 1, coluna 2] */
  sets: [string, string][]
  /** Se a segunda coluna é carga em kg (entra no volume) */
  countsVolume?: boolean
}

export const plannedWorkout = {
  dateLabel: "Sexta, 11/12 · Academia",
  title: "Treino C · potência + superiores",
  subtitle: "5 exercícios planejados",
  exercises: [
    {
      id: "salto-caixa",
      name: "Salto na caixa",
      target: "Meta 3 × 3 · descanso 90 s",
      last: "Última vez: 3 × 3 · caixa 60 cm",
      columns: ["Reps", "Altura (cm)"],
      sets: [
        ["3", "60"],
        ["3", "60"],
        ["3", "60"],
      ],
    },
    {
      id: "barra-fixa",
      name: "Barra fixa",
      target: "Meta 4 × 5–8 · descanso 2 min",
      last: "Última vez: 4 × 7 · peso corporal",
      columns: ["Reps", "Carga extra (kg)"],
      sets: [
        ["7", "0"],
        ["7", "0"],
        ["6", "0"],
        ["6", "0"],
      ],
      countsVolume: true,
    },
    {
      id: "supino-reto",
      name: "Supino reto",
      target: "Meta 3 × 6–8 · RIR 2 · descanso 2 min",
      last: "Última vez: 3 × 8 · 70 kg",
      columns: ["Reps", "Carga (kg)"],
      sets: [
        ["8", "72,5"],
        ["8", "72,5"],
        ["7", "72,5"],
      ],
      countsVolume: true,
    },
    {
      id: "face-pull",
      name: "Face pull",
      target: "Meta 3 × 15 · descanso 45 s",
      last: "Última vez: 3 × 15 · 20 kg",
      columns: ["Reps", "Carga (kg)"],
      sets: [
        ["15", "20"],
        ["15", "20"],
        ["15", "20"],
      ],
      countsVolume: true,
    },
    {
      id: "prancha-lateral",
      name: "Prancha lateral",
      target: "Meta 3 × 30 s cada lado · descanso 45 s",
      last: "Última vez: 3 × 30 s",
      columns: ["Tempo (s)", "Lado"],
      sets: [
        ["30", "E/D"],
        ["30", "E/D"],
        ["30", "E/D"],
      ],
    },
  ] satisfies PlannedExercise[],
}

export const equipmentOptions = [
  "Nenhum extra",
  "Colete 10 kg",
  "Minibands",
  "Elástico",
]

/* -------------------------------- Evolução -------------------------------- */

export const evolutionPeriods = [
  { value: "4s", label: "4 sem" },
  { value: "12s", label: "12 sem" },
  { value: "6m", label: "6 meses" },
  { value: "ano", label: "2027" },
] as const

export type EvolutionPeriod = (typeof evolutionPeriods)[number]["value"]

/** 1RM estimado (kg) por semana, últimas 26 semanas */
export const strengthSeries = Array.from({ length: 26 }, (_, i) => {
  const t = i - 14 // semana 15 = início do bloco de 12 semanas
  return {
    week: `S${i + 1}`,
    agachamento: Math.round((104 + t * 1.15 + (i % 3 === 0 ? 0.6 : 0)) * 10) / 10,
    supino: Math.round((80 + t * 0.65) * 10) / 10,
    terra: Math.round((95 + t * 0.85) * 10) / 10,
  }
})

/** Quantas semanas cada período mostra */
export const periodWeeks: Record<EvolutionPeriod, number> = {
  "4s": 4,
  "12s": 12,
  "6m": 26,
  ano: 26,
}

export const personalRecords = [
  { label: "Agachamento", value: "105 kg × 5" },
  { label: "Supino reto", value: "75 kg × 6" },
  { label: "Barra fixa", value: "+10 kg × 6" },
  { label: "Flexão nórdica", value: "6 reps" },
  { label: "Sprint máx. (jogo)", value: "29,4 km/h" },
]

export const bodyMeasurements = [
  { date: "11/12", weight: "78,4", arm: "39,5", chest: "106", waist: "82" },
  { date: "27/11", weight: "78,6", arm: "39,3", chest: "105,5", waist: "82,5" },
  { date: "13/11", weight: "78,2", arm: "39,2", chest: "105", waist: "82,5" },
  { date: "30/10", weight: "78,5", arm: "39,0", chest: "105", waist: "83" },
]

export const measurementTrend =
  "Tendência: braço e peitoral subindo, cintura caindo. O shape está sendo mantido."

export const footballGames = [
  { game: "J1", distancia: 6.8, sprints: 12 },
  { game: "J2", distancia: 7.1, sprints: 14 },
  { game: "J3", distancia: 6.4, sprints: 13 },
  { game: "J4", distancia: 7.4, sprints: 17 },
  { game: "J5", distancia: 7.2, sprints: 15 },
  { game: "J6", distancia: 7.5, sprints: 19 },
  { game: "J7", distancia: 7.4, sprints: 18 },
  { game: "J8", distancia: 7.8, sprints: 21 },
]

export const evolutionKpis: StatCard[] = [
  { label: "VO2 máx (Watch)", value: "44,1", hint: "1,8 em 12 semanas", trend: "up" },
  { label: "5 km estimado", value: "28:50", hint: "1:56 desde o início", trend: "down" },
  { label: "Frequência média", value: "5,2", unit: "/ sem", hint: "Meta: 5–6 sessões" },
  { label: "Treinos perdidos", value: "2", hint: "nas últimas 12 semanas" },
]

/* --------------------------------- Atleta --------------------------------- */

export const checkInFields = [
  { id: "peso", label: "Peso em jejum (kg)", placeholder: "78,4", inputMode: "decimal" },
  { id: "sono", label: "Horas de sono", placeholder: "7h20", inputMode: "text" },
  { id: "qualidade", label: "Qualidade do sono (1–5)", placeholder: "4", inputMode: "numeric" },
  { id: "dor", label: "Dor muscular (0–10)", placeholder: "2", inputMode: "numeric" },
  { id: "disposicao", label: "Disposição (1–5)", placeholder: "4", inputMode: "numeric" },
  { id: "proteina", label: "Proteína ontem (g)", placeholder: "160", inputMode: "numeric" },
] as const

export const measurementFields = [
  { id: "braco", label: "Braço contraído (cm)", placeholder: "39,5" },
  { id: "peitoral", label: "Peitoral (cm)", placeholder: "106" },
  { id: "cintura", label: "Cintura no umbigo (cm)", placeholder: "82" },
  { id: "coxa", label: "Coxa (cm)", placeholder: "58" },
  { id: "panturrilha", label: "Panturrilha (cm)", placeholder: "38" },
  { id: "gordura", label: "% gordura (opcional)", placeholder: "—" },
] as const

export const nextMeasurement = "A cada 2 semanas · próxima em 25/12"

export const heartRateZones = [
  { zone: "Z1", label: "Recuperação", range: "até 125", color: "var(--zone-1)" },
  { zone: "Z2", label: "Aeróbico leve", range: "126–145", color: "var(--zone-2)" },
  { zone: "Z3", label: "Tempo", range: "146–160", color: "var(--zone-3)" },
  { zone: "Z4", label: "Limiar", range: "161–175", color: "var(--zone-4)" },
  { zone: "Z5", label: "Máximo", range: "176+", color: "var(--zone-5)" },
]
