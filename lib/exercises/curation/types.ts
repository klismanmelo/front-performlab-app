import type {
  BodyRegion,
  CautionSeverity,
  ExerciseTracking,
  ImpactLevel,
  Laterality,
  MovementPattern,
  RelationKind,
} from "../../../generated/prisma/client"

/**
 * Rascunho de curadoria de um exercício importado: tradução, finalidade,
 * técnica, classificação, tags, cuidados e progressões. Escrito para revisão
 * de um profissional (entra como IN_REVIEW, nunca APPROVED).
 */
export type CurationDraft = {
  /** `externalId` do free-exercise-db (ex.: "Romanian_Deadlift"). */
  id: string
  name: string
  aliases?: string[]
  /** Para que serve, em 1–2 frases. */
  purpose: string
  steps: string[]
  cues: string[]
  errors: string[]
  pattern: MovementPattern
  lat: Laterality
  /** Custo de fadiga 1–5. */
  fatigue: 1 | 2 | 3 | 4 | 5
  impact: ImpactLevel
  ecc?: boolean
  /** Slugs de tags; "slug:2" ou "slug:3" dá peso maior. */
  tags: string[]
  /** [região, condição, gravidade, orientação] */
  cautions?: [BodyRegion, string, CautionSeverity, string][]
  /**
   * [tipo, alvo]: o alvo é outro `id` desta lista ou "slug:<slug>" de um
   * exercício padrão. Leitura: o alvo é uma PROGRESSION/REGRESSION/... deste.
   */
  rel?: [RelationKind, string][]
  /** Troca os equipamentos vindos da base (slugs de lib/exercises/catalog.ts). */
  equip?: string[]
  /** Troca o tipo de registro vindo da importação. */
  tracking?: ExerciseTracking
}
