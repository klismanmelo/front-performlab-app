/**
 * Rótulos em português dos enums do banco de exercícios, para as telas.
 * Sem dependência do Prisma: pode ser usado em componentes de cliente.
 */
export const statusLabels = {
  IN_REVIEW: "Em revisão",
  DRAFT: "Rascunho",
  APPROVED: "Aprovado",
  ARCHIVED: "Arquivado",
} as const

export const categoryLabels = {
  STRENGTH: "Força",
  POWER: "Potência",
  CORE: "Core",
  MOBILITY: "Mobilidade",
  CONDITIONING: "Condicionamento",
  OTHER: "Outro",
} as const

export const trackingLabels = {
  REPS_LOAD: "Reps + carga",
  REPS_ONLY: "Só reps",
  REPS_HEIGHT: "Reps + altura",
  TIME: "Tempo",
  DISTANCE: "Distância",
} as const

export const levelLabels = {
  BEGINNER: "Iniciante",
  INTERMEDIATE: "Intermediário",
  ADVANCED: "Avançado",
} as const

export const patternLabels = {
  SQUAT: "Agachar",
  HINGE: "Dobrar o quadril",
  LUNGE: "Avanço / unilateral",
  PUSH_HORIZONTAL: "Empurrar horizontal",
  PUSH_VERTICAL: "Empurrar vertical",
  PULL_HORIZONTAL: "Puxar horizontal",
  PULL_VERTICAL: "Puxar vertical",
  CARRY: "Carregar",
  ROTATION: "Rotação / anti-rotação",
  ANTI_EXTENSION: "Anti-extensão",
  JUMP: "Salto",
  LANDING: "Aterrissagem",
  SPRINT: "Sprint",
  CHANGE_OF_DIRECTION: "Mudança de direção",
  ISOLATION: "Isolado",
  MOBILITY: "Mobilidade",
} as const

export const mechanicLabels = { COMPOUND: "Multiarticular", ISOLATION: "Monoarticular" } as const

export const lateralityLabels = { BILATERAL: "Bilateral", UNILATERAL: "Unilateral", ALTERNATING: "Alternado" } as const

export const impactLabels = { LOW: "Baixo", MEDIUM: "Médio", HIGH: "Alto" } as const

export const muscleRoleLabels = { PRIMARY: "Principal", SECONDARY: "Secundário", STABILIZER: "Estabilizador" } as const

export const regionLabels = {
  NECK: "Pescoço",
  SHOULDER: "Ombro",
  ARM: "Braço",
  CHEST: "Peito",
  UPPER_BACK: "Costas (alta)",
  LOWER_BACK: "Lombar",
  CORE: "Core",
  HIP: "Quadril",
  GROIN: "Virilha",
  THIGH_FRONT: "Coxa (anterior)",
  THIGH_BACK: "Coxa (posterior)",
  KNEE: "Joelho",
  CALF: "Panturrilha",
  ANKLE_FOOT: "Tornozelo / pé",
} as const

export const severityLabels = { AVOID: "Evitar", MODIFY: "Adaptar", WATCH: "Atenção" } as const

export const relationLabels = {
  PROGRESSION: "Progressão",
  REGRESSION: "Regressão",
  VARIATION: "Variação",
  ALTERNATIVE: "Alternativa",
} as const

export const tagGroupLabels = {
  QUALITY: "Capacidade",
  PURPOSE: "Objetivo",
  CONTEXT: "Momento",
  SPORT: "Esporte",
} as const

export const sourceLabels = {
  PRIME: "Prime Atleta",
  FREE_EXERCISE_DB: "free-exercise-db",
  WGER: "wger",
  USER: "Atleta",
} as const
