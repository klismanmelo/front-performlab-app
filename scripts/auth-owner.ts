/**
 * Cria (ou atualiza) a conta do dono do Prime Atleta, com e-mail e senha.
 *
 *   OWNER_EMAIL="voce@exemplo.com" npm run auth:owner
 *
 * - Se já existe uma conta com esse e-mail, só troca a senha.
 * - Se existe o atleta de antes do login (e-mail provisório
 *   pendente+<id>@performlab.local), ele recebe o e-mail e a senha. Todos os
 *   treinos, check-ins e dados do Saúde continuam nele.
 * - Se o banco está vazio, cria a conta.
 *
 * A conta fica como ADMIN e com o e-mail marcado como verificado. A senha vem
 * de OWNER_PASSWORD ou é pedida no terminal. Com mais de um atleta provisório,
 * informe qual com OWNER_USER_ID.
 */
import "dotenv/config"

import { createInterface } from "node:readline/promises"

import { PrismaPg } from "@prisma/adapter-pg"
import { hashPassword } from "better-auth/crypto"

import { PrismaClient } from "../generated/prisma/client"

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
})

const PENDING = { startsWith: "pendente+", endsWith: "@performlab.local" }

async function askPassword() {
  if (process.env.OWNER_PASSWORD) return process.env.OWNER_PASSWORD
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const password = await rl.question("Senha (mínimo 8 caracteres): ")
  rl.close()
  return password
}

async function findOrClaimUser(email: string) {
  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) return { user: existing, action: "conta existente" }

  const ownerId = process.env.OWNER_USER_ID?.trim()
  const pending = await prisma.user.findMany({
    where: ownerId ? { id: ownerId } : { email: PENDING },
    orderBy: { createdAt: "asc" },
  })
  if (pending.length > 1) {
    console.error("Há mais de um atleta sem e-mail. Escolha um com OWNER_USER_ID:")
    for (const u of pending) console.error(`  ${u.id}  ${u.name}  (criado em ${u.createdAt.toISOString().slice(0, 10)})`)
    process.exit(1)
  }
  if (pending.length === 1) {
    const user = await prisma.user.update({ where: { id: pending[0].id }, data: { email } })
    return { user, action: "atleta existente recebeu o e-mail" }
  }
  if (ownerId) throw new Error(`Nenhum usuário com id ${ownerId}`)

  const user = await prisma.user.create({
    data: { name: process.env.OWNER_NAME?.trim() || "Atleta", email },
  })
  return { user, action: "conta nova criada" }
}

async function main() {
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase()
  if (!email || !email.includes("@")) {
    console.error('Informe o e-mail: OWNER_EMAIL="voce@exemplo.com" npm run auth:owner')
    process.exit(1)
  }
  const password = await askPassword()
  if (password.length < 8) {
    console.error("A senha precisa ter pelo menos 8 caracteres.")
    process.exit(1)
  }

  const { user, action } = await findOrClaimUser(email)
  const hash = await hashPassword(password)

  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { role: "ADMIN", emailVerified: true } })
    // Login por e-mail e senha no Better Auth = conta "credential" com o hash.
    const credential = await tx.account.findFirst({ where: { userId: user.id, providerId: "credential" } })
    if (credential) {
      await tx.account.update({ where: { id: credential.id }, data: { password: hash } })
    } else {
      await tx.account.create({
        data: { userId: user.id, providerId: "credential", accountId: user.id, password: hash },
      })
    }
  })

  console.info(`Pronto (${action}): entre com ${email}.`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
