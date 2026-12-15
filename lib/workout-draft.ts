/**
 * Rascunho do treino em andamento, guardado no próprio aparelho (localStorage).
 *
 * Se o celular bloquear e a página recarregar, o registro volta de onde parou.
 * Nada vai para o banco até o atleta tocar em "Finalizar treino".
 */

/** Minutos sem nenhuma alteração até o treino pausar sozinho e avisar. */
export const IDLE_PAUSE_MINUTES = 15
export const IDLE_PAUSE_MS = IDLE_PAUSE_MINUTES * 60_000

/** Rascunho mais velho que isso é tratado como esquecido (pergunta antes de abrir). */
export const DRAFT_STALE_MS = 12 * 60 * 60_000

const STORAGE_KEY = "prime-atleta:treino-em-andamento"
const VERSION = 1

export type StopwatchState = {
  startedAt: number | null
  firstStartedAt: number | null
  accumulated: number
}

export type DraftSetRow = { a: string; b: string; done: boolean; hintA?: string; hintB?: string }

export type WorkoutDraft<Entry = unknown> = {
  v: typeof VERSION
  /** Identifica o treino: modelo/livre + sessão planejada. */
  key: string
  /** Onde reabrir o treino. */
  href: string
  /** Texto do campo "Nome do treino" (vazio no livre até digitar). */
  title: string
  /** Nome para mostrar nos avisos. */
  label: string
  timer: StopwatchState
  entries: Entry[]
  rpe: number | null
  energy: string
  soreness: string
  equipment: string
  notes: string
  manualMinutes: string
  saveAsTemplate: boolean
  /** Última alteração feita pelo atleta (séries, peso, reps…). */
  lastActivityAt: number
  /** Pausado pelo sistema por inatividade (mostra o aviso ao voltar). */
  idlePaused: boolean
  savedAt: number
  /** Para o resumo no aviso de "treino em andamento". */
  progress: { done: number; total: number }
}

export function workoutDraftKey(w: { free?: boolean; templateId: string | null; plannedSessionId: string | null }) {
  return `${w.free ? "livre" : w.templateId}-${w.plannedSessionId}`
}

export function workoutHref(w: { free?: boolean; templateId: string | null }) {
  return w.free ? "/treino?livre=1" : `/treino?templateId=${w.templateId}`
}

export function readWorkoutDraft<Entry = unknown>(): WorkoutDraft<Entry> | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const draft = JSON.parse(raw) as WorkoutDraft<Entry>
    if (draft?.v !== VERSION || !Array.isArray(draft.entries)) return null
    return draft
  } catch {
    return null
  }
}

export function writeWorkoutDraft(draft: WorkoutDraft) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft))
    window.dispatchEvent(new Event(DRAFT_EVENT))
  } catch {
    // Modo privado/sem espaço: segue sem rascunho.
  }
}

export function clearWorkoutDraft() {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
    window.dispatchEvent(new Event(DRAFT_EVENT))
  } catch {
    // ignora
  }
}

const DRAFT_EVENT = "prime-atleta:treino-rascunho"

/** Para `useSyncExternalStore`: avisa quando o rascunho muda (nesta aba ou em outra). */
export function subscribeWorkoutDraft(onChange: () => void) {
  const onStorage = (e: StorageEvent) => e.key === STORAGE_KEY && onChange()
  window.addEventListener(DRAFT_EVENT, onChange)
  window.addEventListener("storage", onStorage)
  return () => {
    window.removeEventListener(DRAFT_EVENT, onChange)
    window.removeEventListener("storage", onStorage)
  }
}

/** Texto cru do rascunho: string é estável entre leituras, bom para `useSyncExternalStore`. */
export function workoutDraftSnapshot() {
  try {
    return window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

export function isDraftStale(draft: { savedAt: number } | null, now = Date.now()) {
  return !!draft && now - draft.savedAt > DRAFT_STALE_MS
}

export function minutesAgoLabel(ts: number, now = Date.now()) {
  const min = Math.max(0, Math.round((now - ts) / 60_000))
  if (min < 1) return "agora há pouco"
  if (min < 60) return `há ${min} min`
  const h = Math.floor(min / 60)
  return h < 24 ? `há ${h} h` : `há ${Math.floor(h / 24)} dia(s)`
}
