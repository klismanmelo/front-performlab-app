/** Erros que o Better Auth manda na volta do Google (/entrar?error=...). */
const oauthErrors: Record<string, string> = {
  access_denied: "O acesso foi cancelado na tela do Google.",
  account_not_linked:
    "Já existe uma conta com esse e-mail. Entre com e-mail e senha; o Google é ligado depois que o e-mail for confirmado.",
  signup_disabled: "O cadastro de novas contas está fechado no momento.",
  email_not_found: "O Google não informou o e-mail da conta.",
  state_mismatch: "O login com o Google expirou ou foi aberto em outro navegador. Tente de novo.",
  please_restart_the_process: "O login com o Google expirou. Tente de novo.",
}

/** Mensagem para o ?error= da volta do Google (null se não houver). */
export function oauthErrorMessage(code: string | undefined | null) {
  if (!code) return null
  return oauthErrors[code.toLowerCase()] ?? "Não deu para entrar com o Google. Tente de novo."
}
