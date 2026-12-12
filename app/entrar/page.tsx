import { Suspense } from "react"
import type { Metadata } from "next"

import { stravaLoginEnabled } from "@/auth.config"
import { connectStrava } from "@/app/strava-actions"
import { StravaLogo } from "@/components/app/strava-logo"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export const metadata: Metadata = { title: "Entrar" }

const errors: Record<string, string> = {
  other_athlete: "Este PerformLab já está ligado a outra conta do Strava. Desconecte na tela Atleta antes de trocar.",
  athlete_not_allowed: "Esta conta do Strava não tem acesso a este PerformLab.",
  AccessDenied: "O Strava não liberou o acesso. Tente de novo e autorize o PerformLab.",
  // O Auth.js devolve "Configuration" também quando o Strava recusa o Client
  // ID/Secret na troca do código pelo token.
  Configuration:
    "O Strava recusou o login do app. Confira se AUTH_STRAVA_ID e AUTH_STRAVA_SECRET no .env são o Client ID e o Client Secret de strava.com/settings/api e reinicie o npm run dev.",
}

const notConfigured =
  "O login com o Strava não está configurado. Preencha AUTH_STRAVA_ID, AUTH_STRAVA_SECRET e AUTH_SECRET no .env."

export default function EntrarPage({ searchParams }: PageProps<"/entrar">) {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 pt-6 md:pt-16">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl font-bold">Entrar no PerformLab</CardTitle>
          <CardDescription>
            Use sua conta do Strava. O PerformLab liga cada treino à atividade do Strava e escreve o código
            da sessão e as cargas na descrição.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Suspense fallback={<StravaButton redirectTo="/" />}>
            <LoginForm searchParams={searchParams} />
          </Suspense>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Na tela do Strava, deixe marcadas as opções de ver atividades (inclusive as privadas) e de
            editar atividades. Só o ID da atividade fica guardado aqui.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

async function LoginForm({ searchParams }: { searchParams: PageProps<"/entrar">["searchParams"] }) {
  const params = await searchParams
  const from = typeof params.de === "string" && params.de.startsWith("/") ? params.de : "/"
  const error = typeof params.error === "string" ? params.error : null
  return (
    <>
      {!stravaLoginEnabled() && (
        <p className="rounded-lg bg-muted/60 p-3 text-sm">{notConfigured}</p>
      )}
      {error && (
        <p role="alert" className="rounded-lg bg-destructive/15 p-3 text-sm text-destructive">
          {errors[error] ?? "Não deu para entrar. Tente de novo."}
        </p>
      )}
      <StravaButton redirectTo={from} />
    </>
  )
}

function StravaButton({ redirectTo }: { redirectTo: string }) {
  return (
    <form action={connectStrava.bind(null, redirectTo)}>
      <button
        type="submit"
        className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#FC5200] px-4 text-sm font-semibold text-white transition hover:bg-[#e04a00] focus-visible:ring-3 focus-visible:ring-[#FC5200]/50 focus-visible:outline-none"
      >
        <StravaLogo />
        Entrar com o Strava
      </button>
    </form>
  )
}
