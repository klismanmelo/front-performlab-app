"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { CheckIcon, CopyIcon, SmartphoneIcon, Trash2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import { api, errorMessage } from "@/lib/api-client"
import type { SyncDeviceRow } from "@/lib/services/sync-devices"

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  })

const isLocalhost = (url: string) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/.test(url)

/** Esquema de URL do app Prime Atleta Sync (ios/PrimeAtletaSync/Info.plist). */
const APP_SCHEME = "primeatleta-sync"

/**
 * Conecta o app Prime Atleta Sync (iPhone), que envia o Apple Health sozinho.
 * "Conectar iPhone" cria um token para o aparelho; no iPhone, o botão "Abrir no
 * app" já entrega o endereço e o token ao app. No computador, dá para copiar e
 * colar (a área de transferência universal da Apple leva para o iPhone).
 */
export function IphoneSyncCard({ devices }: { devices: SyncDeviceRow[] }) {
  const router = useRouter()
  const [creating, setCreating] = useState(false)
  const [removing, setRemoving] = useState<string | null>(null)
  const [pairing, setPairing] = useState<{ token: string } | null>(null)
  const [server, setServer] = useState("")
  const [copied, setCopied] = useState<"token" | "server" | null>(null)

  async function connect() {
    setCreating(true)
    try {
      const { token } = await api<{ id: string; token: string }>("/devices", { body: { name: "iPhone" } })
      // O endereço do servidor é o mesmo que o navegador está usando agora.
      setServer(window.location.origin)
      setPairing({ token })
      router.refresh()
    } catch (error) {
      toast.add({ title: "Não foi possível conectar", description: errorMessage(error), type: "error" })
    } finally {
      setCreating(false)
    }
  }

  async function remove(id: string) {
    setRemoving(id)
    try {
      await api(`/devices?id=${encodeURIComponent(id)}`, { method: "DELETE" })
      toast.add({ title: "Aparelho removido", description: "Ele não envia mais dados para esta conta.", type: "success" })
      router.refresh()
    } catch (error) {
      toast.add({ title: "Não foi possível remover", description: errorMessage(error), type: "error" })
    } finally {
      setRemoving(null)
    }
  }

  async function copy(what: "token" | "server", value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(what)
      setTimeout(() => setCopied(null), 2000)
    } catch {
      toast.add({ title: "Não deu para copiar", description: "Selecione o texto e copie à mão.", type: "error" })
    }
  }

  const appLink = pairing
    ? `${APP_SCHEME}://conectar?servidor=${encodeURIComponent(server)}&token=${encodeURIComponent(pairing.token)}`
    : ""

  return (
    <div className="flex flex-col gap-4">
      {devices.length > 0 && (
        <ul className="flex flex-col gap-2" aria-label="Aparelhos conectados">
          {devices.map((d) => (
            <li key={d.id} className="flex items-center gap-3 rounded-lg bg-muted/60 p-3 text-sm">
              <SmartphoneIcon className="size-5 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{d.name}</p>
                <p className="text-xs text-muted-foreground">
                  {d.lastSyncAt ? `Último envio em ${dateTime(d.lastSyncAt)}` : "Ainda não enviou dados"}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remover ${d.name}`}
                disabled={removing !== null}
                onClick={() => remove(d.id)}
              >
                <Trash2Icon />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {pairing ? (
        <div className="flex flex-col gap-3 rounded-lg border border-primary/40 p-3 text-sm">
          <p className="font-medium">Pronto. Agora leve a conexão para o app:</p>
          <p className="text-muted-foreground">
            <span className="text-foreground">Abrindo esta tela no iPhone:</span> toque no botão abaixo e o app se
            conecta sozinho.
          </p>
          <Button className="h-11" nativeButton={false} render={<a href={appLink} />}>
            <SmartphoneIcon />
            Abrir no app Prime Atleta Sync
          </Button>
          <p className="text-muted-foreground">
            <span className="text-foreground">No computador:</span> copie o endereço e o código e cole nos campos do
            app (com a mesma conta Apple, o que você copia no Mac já cola no iPhone).
          </p>
          <CopyRow label="Endereço" value={server} copied={copied === "server"} onCopy={() => copy("server", server)} />
          {isLocalhost(server) && (
            <p className="rounded-lg bg-amber-400/15 p-2 text-xs text-amber-300">
              Este endereço só funciona neste computador. No app, use o IP do computador na rede Wi-Fi (ex.:
              http://192.168.0.10:3000) ou o endereço do site publicado.
            </p>
          )}
          <CopyRow
            label="Código"
            value={pairing.token}
            copied={copied === "token"}
            onCopy={() => copy("token", pairing.token)}
          />
          <p className="text-xs text-muted-foreground">
            O código aparece só agora. Se perder, remova o aparelho e conecte de novo.
          </p>
          <Button variant="ghost" size="sm" onClick={() => setPairing(null)}>
            Concluído
          </Button>
        </div>
      ) : (
        <Button variant={devices.length ? "outline" : "default"} className="h-11 sm:w-fit" disabled={creating} onClick={connect}>
          <SmartphoneIcon />
          {creating ? "Conectando…" : devices.length ? "Conectar outro iPhone" : "Conectar iPhone"}
        </Button>
      )}
    </div>
  )
}

function CopyRow({ label, value, copied, onCopy }: { label: string; value: string; copied: boolean; onCopy: () => void }) {
  return (
    <div className="flex items-center gap-2 rounded-lg bg-muted/60 p-2">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] text-muted-foreground">{label}</p>
        <p className="truncate font-mono text-xs select-all">{value}</p>
      </div>
      <Button variant="ghost" size="icon" aria-label={`Copiar ${label.toLowerCase()}`} onClick={onCopy}>
        {copied ? <CheckIcon /> : <CopyIcon />}
      </Button>
    </div>
  )
}
