"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { FormField } from "@/components/app/form-field"
import { Notice } from "@/components/app/notice"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { authClient } from "@/lib/auth-client"
import { GoogleButton } from "./google-button"

/** Mensagens para os códigos de erro do Better Auth. */
const errors: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "E-mail ou senha incorretos.",
  INVALID_EMAIL: "Esse e-mail não parece válido.",
  USER_ALREADY_EXISTS: "Já existe uma conta com esse e-mail. Entre com ela.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Já existe uma conta com esse e-mail. Entre com ela.",
  PASSWORD_TOO_SHORT: "A senha precisa ter pelo menos 8 caracteres.",
  PASSWORD_TOO_LONG: "A senha é longa demais.",
  EMAIL_PASSWORD_SIGN_UP_DISABLED: "O cadastro de novas contas está fechado no momento.",
}

function messageFor(error: { code?: string; status?: number; message?: string }) {
  if (error.status === 429) return "Muitas tentativas. Espere um minuto e tente de novo."
  return (error.code && errors[error.code]) || "Não deu para continuar. Tente de novo."
}

/** Formulário de entrada (e-mail e senha) e de cadastro (nome, e-mail e senha). */
export function AuthForm({
  mode,
  redirectTo = "/",
  google = false,
  passwordSignUp = true,
  initialError = null,
}: {
  mode: "entrar" | "cadastro"
  redirectTo?: string
  /** Mostra "Continuar com Google" (app do Google configurado). */
  google?: boolean
  /** No cadastro: se a conta por e-mail e senha está aberta. */
  passwordSignUp?: boolean
  /** Erro vindo da volta do Google (?error=). */
  initialError?: string | null
}) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(initialError)
  const [pending, setPending] = useState(false)
  const signUp = mode === "cadastro"

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get("email") ?? "").trim()
    const password = String(form.get("password") ?? "")
    setError(null)

    if (signUp && password !== String(form.get("confirm") ?? "")) {
      setError("As senhas não são iguais.")
      return
    }

    setPending(true)
    const { error } = signUp
      ? await authClient.signUp.email({
          name: String(form.get("name") ?? "").trim(),
          email,
          password,
        })
      : await authClient.signIn.email({ email, password })
    if (error) {
      setPending(false)
      setError(messageFor(error))
      return
    }
    router.replace(redirectTo)
    router.refresh()
  }

  const showPassword = !signUp || passwordSignUp

  return (
    <div className="flex flex-col gap-4">
      {google && <GoogleButton redirectTo={redirectTo} />}
      {google && showPassword && (
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          ou com e-mail e senha
          <span className="h-px flex-1 bg-border" />
        </div>
      )}
      {!showPassword && !google && (
        <Notice>O cadastro de novas contas ainda está fechado. Se você já tem conta, é só entrar.</Notice>
      )}
      {!showPassword && error && (
        <Notice tone="destructive" role="alert">
          {error}
        </Notice>
      )}
      {showPassword && (
        // method="post": se o formulário for enviado antes do JS carregar, a
        // senha não vai parar na URL.
        <form onSubmit={onSubmit} method="post" className="flex flex-col gap-4">
          {signUp && (
            <FormField id="name" label="Nome">
              <Input id="name" name="name" autoComplete="name" required maxLength={80} />
            </FormField>
          )}
          <FormField id="email" label="E-mail">
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </FormField>
          <FormField id="password" label="Senha">
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete={signUp ? "new-password" : "current-password"}
              required
              minLength={signUp ? 8 : undefined}
            />
            {signUp && <p className="text-xs text-muted-foreground">Pelo menos 8 caracteres.</p>}
          </FormField>
          {signUp && (
            <FormField id="confirm" label="Repita a senha">
              <Input
                id="confirm"
                name="confirm"
                type="password"
                autoComplete="new-password"
                required
              />
            </FormField>
          )}

          {error && (
            <Notice tone="destructive" role="alert">
          {error}
        </Notice>
          )}

          <Button type="submit" size="lg" disabled={pending}>
            {pending ? (signUp ? "Criando conta…" : "Entrando…") : signUp ? "Criar conta" : "Entrar"}
          </Button>
        </form>
      )}

      <p className="text-center text-sm text-muted-foreground">
        {signUp ? (
          <>
            Já tem conta?{" "}
            <Link href="/entrar" className="font-medium text-foreground underline-offset-4 hover:underline">
              Entrar
            </Link>
          </>
        ) : (
          <>
            Ainda não tem conta?{" "}
            <Link href="/cadastro" className="font-medium text-foreground underline-offset-4 hover:underline">
              Criar conta
            </Link>
          </>
        )}
      </p>
    </div>
  )
}
