import type { Prisma } from "../../generated/prisma/client"

/**
 * Exercícios que o atleta enxerga: os oficiais já aprovados pela curadoria e
 * os que ele mesmo criou. Rascunhos importados (DRAFT/IN_REVIEW) ficam de fora.
 */
export function visibleExercisesWhere(userId: string): Prisma.ExerciseWhereInput {
  return {
    isActive: true,
    OR: [{ userId: null, status: "APPROVED" }, { userId }],
  }
}
