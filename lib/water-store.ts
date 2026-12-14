"use client"

import { useSyncExternalStore } from "react"

import { api, errorMessage } from "@/lib/api-client"
import { sumEntries, waterTotal, type ClientWater, type WaterEntry } from "@/lib/water"

/*
 * Água de hoje no navegador, compartilhada pelo card do Painel e pelo botão
 * rápido do menu. Cada toque aparece na hora (otimista) e vai para o servidor
 * numa fila, um de cada vez, na ordem: "+250, +250, desfazer" chega certo
 * mesmo com a rede lenta. Se um envio falhar, o toque é desfeito na tela.
 */

export type WaterState = ClientWater & { status: "loading" | "ready" | "error" }

const empty: WaterState = {
  status: "loading",
  date: "",
  entries: [],
  healthMl: null,
  goal: 0,
  trainingDay: false,
  gameDay: false,
  heat: null,
}

let state: WaterState = empty
const listeners = new Set<() => void>()
const settledListeners = new Set<() => void>()
let queue: Promise<unknown> = Promise.resolve()
let pending = 0
let loading: Promise<void> | null = null

function set(next: Partial<WaterState>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Avisado quando a fila esvazia (para o Painel recarregar a semana e os gráficos). */
export function onWaterSettled(listener: () => void) {
  settledListeners.add(listener)
  return () => {
    settledListeners.delete(listener)
  }
}

export function useWater() {
  return useSyncExternalStore(subscribe, () => state, () => state)
}

/** Dados vindos do servidor. Ignorados enquanto houver toque a caminho. */
export function hydrateWater(data: ClientWater) {
  if (pending > 0) return
  set({ ...data, status: "ready" })
}

/** Busca a água de hoje (uma vez, ou de novo quando o dia virou). */
export function loadWater(force = false) {
  if (loading) return loading
  if (!force && state.status === "ready") return Promise.resolve()
  loading = api<ClientWater>("/water")
    .then(hydrateWater)
    .catch(() => {
      if (state.status !== "ready") set({ status: "error" })
    })
    .finally(() => {
      loading = null
    })
  return loading
}

function enqueue(run: () => Promise<unknown>, rollback: () => void, onError: (message: string) => void) {
  pending++
  queue = queue
    .then(run)
    .catch((error) => {
      rollback()
      onError(errorMessage(error))
    })
    .finally(() => {
      pending--
      if (pending === 0) settledListeners.forEach((l) => l())
    })
}

function newId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/** Registra um copo. Devolve o registro (para o "desfazer"). */
export function addWater(ml: number, onError: (message: string) => void): WaterEntry {
  const entry: WaterEntry = { id: newId(), ml, at: new Date().toISOString() }
  set({ entries: [...state.entries, entry] })
  enqueue(
    () => api("/water", { body: { id: entry.id, ml } }),
    () => set({ entries: state.entries.filter((e) => e.id !== entry.id) }),
    onError
  )
  return entry
}

/** Apaga um registro de hoje. */
export function removeWater(id: string, onError: (message: string) => void) {
  const removed = state.entries.find((e) => e.id === id)
  if (!removed) return
  set({ entries: state.entries.filter((e) => e.id !== id) })
  enqueue(
    () => api(`/water?id=${encodeURIComponent(id)}`, { method: "DELETE" }),
    () => set({ entries: [...state.entries, removed].sort((a, b) => a.at.localeCompare(b.at)) }),
    onError
  )
}

/** Números derivados para a tela. */
export function waterView(s: WaterState) {
  const appMl = sumEntries(s.entries)
  const totalMl = waterTotal({ entries: s.entries, healthMl: s.healthMl }) ?? 0
  const pct = s.goal ? Math.min(100, (totalMl / s.goal) * 100) : 0
  return {
    appMl,
    totalMl,
    pct,
    reached: s.goal > 0 && totalMl >= s.goal,
    missingMl: Math.max(0, s.goal - totalMl),
    /** O Saúde tem mais água hoje do que o app: o total mostrado é o dele. */
    healthAhead: s.healthMl !== null && s.healthMl > appMl,
  }
}
