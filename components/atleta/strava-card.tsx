"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { ExternalLinkIcon, Link2Icon, RefreshCwIcon, Unlink2Icon } from "lucide-react"

import { disconnectStrava } from "@/app/strava-actions"
import { StravaLogo } from "@/components/app/strava-logo"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import { api, errorMessage } from "@/lib/api-client"
import type { SessionLinkRow, StravaCandidate, StravaStatus } from "@/lib/services/strava"

type LinkResult = { linked: boolean; reason?: string; code?: string; descriptionUpdated?: boolean; warning?: string }

const reasons: Record<string, string> = {
  no_match: "nenhuma atividade no horário",
  ambiguous: "mais de uma atividade no horário, escolha",
  already_linked: "já ligada",
  not_connected: "Strava não conectado",
}

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  })

const timeOnly = (iso: string) =>
  new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })

/** Mensagens da volta da autorização do Strava (?strava=...). */
const notices: Record<string, { text: string; error: boolean }> = {
  conectado: { text: "Strava conectado.", error: false },
  cancelado: { text: "A conexão foi cancelada na tela do Strava.", error: true },
  expirou: { text: "A conexão expirou ou foi aberta em outro navegador. Tente de novo.", error: true },
  missing_scope: {
    text: "O Strava não liberou a leitura das atividades. Conecte de novo e deixe a opção marcada.",
    error: true,
  },
  other_user: { text: "Essa conta do Strava já está ligada a outro usuário do Prime Atleta.", error: true },
  exchange_failed: { text: "O Strava recusou a conexão. Tente de novo em instantes.", error: true },
  nao_configurado: { text: "O app do Strava não está configurado no servidor.", error: true },
}

function Notice({ code }: { code: string }) {
  const notice = notices[code]
  if (!notice) return null
  return (
    <p
      role={notice.error ? "alert" : "status"}
      className={
        notice.error
          ? "rounded-lg bg-destructive/15 p-3 text-sm text-destructive"
          : "rounded-lg bg-primary/15 p-3 text-sm text-primary"
      }
    >
      {notice.text}
    </p>
  )
}

export function StravaCard({
  status,
  sessions,
  notice,
}: {
  status: StravaStatus
  sessions: SessionLinkRow[]
  notice?: string
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [syncing, setSyncing] = useState(false)

  if (!status.connected) {
    return (
      <div className="flex flex-col gap-3">
        {notice && notice !== "conectado" && <Notice code={notice} />}
        <p className="text-sm text-muted-foreground">
          {status.configured
            ? "O Strava é opcional. Conecte para ligar cada treino à atividade do Watch e ver os números do Strava no Painel e na Evolução."
            : "Falta configurar o app do Strava no servidor (AUTH_STRAVA_ID e AUTH_STRAVA_SECRET). Veja o README."}
        </p>
        {status.configured && (
          // Link comum (não fetch): a rota redireciona para a tela de autorização do Strava.
          <a
            href="/api/integrations/strava/connect"
            className="flex h-10 w-fit items-center gap-2 rounded-lg bg-[#FC5200] px-4 text-sm font-semibold text-white hover:bg-[#e04a00]"
          >
            <StravaLogo />
            Conectar com o Strava
          </a>
        )}
        <p className="text-xs leading-relaxed text-muted-foreground">
          Na tela do Strava, deixe marcadas as opções de ver atividades (inclusive as privadas) e de editar
          atividades.
        </p>
      </div>
    )
  }

  async function syncRecent() {
    setSyncing(true)
    try {
      const results = await api<{ code: string; result: LinkResult }[]>("/strava", { method: "POST" })
      const linked = results.filter((r) => r.result.linked)
      toast.add({
        title: linked.length ? `${linked.length} treino(s) ligado(s)` : "Nada novo para ligar",
        description: results.length
          ? results.map((r) => `${r.code}: ${r.result.linked ? "ligado" : reasons[r.result.reason ?? ""] ?? r.result.reason}`).join(" · ")
          : "Todos os treinos dos últimos 3 dias já estão ligados.",
        type: linked.length ? "success" : "info",
      })
      router.refresh()
    } catch (error) {
      toast.add({ title: "Não deu para falar com o Strava", description: errorMessage(error), type: "error" })
    } finally {
      setSyncing(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {notice === "conectado" && <Notice code={notice} />}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge variant="secondary" className="gap-1">
          <StravaLogo className="size-3 text-[#FC5200]" />
          Conectado · atleta {status.athleteId}
        </Badge>
        {!status.canWrite && (
          <>
            <Badge variant="destructive">Sem permissão para editar atividades</Badge>
            <a href="/api/integrations/strava/connect" className="text-xs font-medium underline-offset-4 hover:underline">
              Conectar de novo
            </a>
          </>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={syncRecent} disabled={syncing}>
          <RefreshCwIcon className={syncing ? "animate-spin" : undefined} />
          Ligar treinos dos últimos 3 dias
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() => startTransition(() => disconnectStrava())}
        >
          Desconectar
        </Button>
      </div>

      <ul className="flex flex-col divide-y rounded-lg border">
        {sessions.length === 0 && (
          <li className="p-3 text-sm text-muted-foreground">Nenhum treino concluído ainda.</li>
        )}
        {sessions.map((s) => (
          <SessionRow key={s.id} session={s} />
        ))}
      </ul>
    </div>
  )
}

function SessionRow({ session }: { session: SessionLinkRow }) {
  const router = useRouter()
  const [candidates, setCandidates] = useState<StravaCandidate[] | null>(null)
  const [busy, setBusy] = useState(false)

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    try {
      await fn()
    } catch (error) {
      toast.add({ title: "Não deu certo", description: errorMessage(error), type: "error" })
    } finally {
      setBusy(false)
    }
  }

  const loadCandidates = () =>
    run(async () => setCandidates(await api<StravaCandidate[]>(`/sessions/${session.id}/strava`)))

  const link = (activityId: string) =>
    run(async () => {
      const result = await api<LinkResult>(`/sessions/${session.id}/strava`, { body: { activityId } })
      toast.add({
        title: `${session.code} ligado ao Strava`,
        description: result.descriptionUpdated ? "Código e cargas escritos na descrição." : result.warning,
        type: result.descriptionUpdated ? "success" : "warning",
      })
      setCandidates(null)
      router.refresh()
    })

  const unlink = () =>
    run(async () => {
      await api(`/sessions/${session.id}/strava`, { method: "DELETE" })
      router.refresh()
    })

  return (
    <li className="flex flex-col gap-2 p-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">
            <span className="font-heading text-muted-foreground">{session.code}</span> · {session.title}
          </p>
          <p className="text-xs text-muted-foreground">
            {dateTime(session.start)}–{timeOnly(session.end)}
          </p>
        </div>
        {session.stravaActivityId ? (
          <div className="flex items-center gap-1">
            <a
              href={`https://www.strava.com/activities/${session.stravaActivityId}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#FC5200] hover:underline"
            >
              Ver no Strava
              <ExternalLinkIcon className="size-3" />
            </a>
            <Button size="icon-sm" variant="ghost" aria-label="Desfazer vínculo" disabled={busy} onClick={unlink}>
              <Unlink2Icon />
            </Button>
          </div>
        ) : (
          <Button size="sm" variant="outline" disabled={busy} onClick={candidates ? () => setCandidates(null) : loadCandidates}>
            <Link2Icon />
            {candidates ? "Fechar" : "Escolher atividade"}
          </Button>
        )}
      </div>

      {candidates && (
        <ul className="flex flex-col gap-1">
          {candidates.length === 0 && (
            <li className="text-xs text-muted-foreground">Nenhuma atividade no Strava perto desse horário.</li>
          )}
          {candidates.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                disabled={busy || Boolean(c.linkedTo)}
                onClick={() => link(c.id)}
                className="flex w-full items-center gap-2 rounded-md bg-muted/50 px-3 py-2 text-left text-xs hover:bg-muted disabled:opacity-50"
              >
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-medium">{c.name}</span> · {c.sportType} · {dateTime(c.start)} · {c.elapsedMin} min
                </span>
                {c.linkedTo ? (
                  <span className="text-muted-foreground">já ligada</span>
                ) : !c.compatible ? (
                  <span className="text-muted-foreground">tipo diferente</span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}
