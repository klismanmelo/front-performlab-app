import { cache } from "react"
import { z } from "zod"

import { prisma } from "@/lib/db"
import { dateFromKey, dayKey } from "@/lib/dates"
import { createDefaultPlan } from "@/lib/default-plan"
import { getSession, requireUserId, UnauthorizedError } from "./session"

/**
 * Atleta logado. Todos os serviços passam por aqui (ou por
 * getCurrentAthleteId), então cada um só enxerga os dados do próprio usuário.
 * Sem sessão válida lança UnauthorizedError (401 nas rotas da API).
 */
export async function getCurrentAthlete() {
  const user = await prisma.user.findUnique({ where: { id: await requireUserId() } })
  if (!user) throw new UnauthorizedError()
  return user
}

/** Atleta pelo id (app do iPhone, que entra com o token do aparelho e não com a sessão). */
export async function getAthleteById(id: string) {
  const user = await prisma.user.findUnique({ where: { id } })
  if (!user) throw new UnauthorizedError()
  return user
}

export async function getCurrentAthleteId() {
  return requireUserId()
}

export const athleteUpdateSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome").max(80),
  birthDate: z.iso.date().nullable(),
  heightCm: z.number().min(100).max(250).nullable(),
  position: z.string().trim().max(40).nullable(),
  dominantFoot: z.enum(["RIGHT", "LEFT", "BOTH"]).nullable(),
  equipment: z.array(z.string().trim().min(1).max(40)).max(20),
  injuries: z.string().trim().max(500).nullable(),
  maxHeartRate: z.number().int().min(120).max(230).nullable(),
})

export type AthleteUpdate = z.infer<typeof athleteUpdateSchema>

export async function updateAthlete(input: AthleteUpdate) {
  const athlete = await getCurrentAthlete()
  return prisma.user.update({
    where: { id: athlete.id },
    data: {
      ...input,
      birthDate: input.birthDate ? dateFromKey(input.birthDate) : null,
    },
  })
}

/**
 * Conclui a tela de boas-vindas: grava o perfil (se veio; dá para pular) e
 * cria os treinos A/B/C e a semana-modelo da conta. Rodar de novo não duplica.
 */
export async function completeOnboarding(profile: AthleteUpdate | null) {
  const userId = await getCurrentAthleteId()
  if (profile) await updateAthlete(profile)
  await createDefaultPlan(prisma, userId)
  await prisma.user.update({ where: { id: userId }, data: { onboardedAt: new Date() } })
}

export function ageFrom(birthDate: Date | null, today = dayKey()) {
  if (!birthDate) return null
  const birth = birthDate.toISOString().slice(0, 10)
  const [by, bm, bd] = birth.split("-").map(Number)
  const [ty, tm, td] = today.split("-").map(Number)
  return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0)
}

const footLabels = { RIGHT: "Direito", LEFT: "Esquerdo", BOTH: "Ambos" } as const

/** Perfil pronto para a tela do atleta. */
export async function getAthleteProfile() {
  const athlete = await getCurrentAthlete()
  const age = ageFrom(athlete.birthDate)
  const maxHr = athlete.maxHeartRate ?? (age ? 220 - age : null)

  return {
    name: athlete.name,
    initials: initialsOf(athlete.name),
    age,
    heightCm: athlete.heightCm,
    position: athlete.position,
    dominantFoot: athlete.dominantFoot,
    dominantFootLabel: athlete.dominantFoot ? footLabels[athlete.dominantFoot] : null,
    equipment: athlete.equipment,
    injuries: athlete.injuries,
    birthDate: athlete.birthDate?.toISOString().slice(0, 10) ?? null,
    maxHeartRate: athlete.maxHeartRate,
    heartRate: {
      max: maxHr,
      source: athlete.maxHeartRate ? ("informada" as const) : age ? ("idade" as const) : null,
      zones: maxHr ? heartRateZones(maxHr) : [],
    },
  }
}

/** Nome e iniciais para o menu do app, em todas as telas. Null sem login. */
export const getAthleteBadge = cache(async () => {
  const session = await getSession()
  if (!session) return null
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { name: true } })
  return user && { name: user.name, initials: initialsOf(user.name) }
})

export type AthleteProfile = Awaited<ReturnType<typeof getAthleteProfile>>

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const letters = parts.length > 1 ? parts[0][0] + parts.at(-1)![0] : (parts[0] ?? "A").slice(0, 2)
  return letters.toUpperCase()
}

/** Zonas por % da FC máxima (50–60, 60–70, 70–80, 80–90, 90–100). */
export function heartRateZones(maxHr: number) {
  const bpm = (pct: number) => Math.round((maxHr * pct) / 100)
  return [
    { zone: "Z1", label: "Recuperação", range: `até ${bpm(60)}`, color: "var(--zone-1)" },
    { zone: "Z2", label: "Aeróbico leve", range: `${bpm(60) + 1}–${bpm(70)}`, color: "var(--zone-2)" },
    { zone: "Z3", label: "Tempo", range: `${bpm(70) + 1}–${bpm(80)}`, color: "var(--zone-3)" },
    { zone: "Z4", label: "Limiar", range: `${bpm(80) + 1}–${bpm(90)}`, color: "var(--zone-4)" },
    { zone: "Z5", label: "Máximo", range: `${bpm(90) + 1}+`, color: "var(--zone-5)" },
  ]
}
