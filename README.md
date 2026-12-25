# Prime Atleta

Gerenciamento de performance para academia + futebol. Next.js 16, React 19,
Tailwind 4, Prisma ORM 7 e PostgreSQL.

O app se chamava PerformLab. O símbolo é o A′ (desenho em `lib/brand-mark.ts`).
A logo fica em
`public/logo/` (SVG: horizontal, linha, vertical e símbolo, cada um para fundo
escuro, fundo claro, branco e preto) e os ícones do app em `app/favicon.ico`,
`app/icon.svg`, `app/apple-icon.png` e `public/icons/`. Tudo sai de
`npx tsx scripts/brand-assets.mts`; não edite os arquivos à mão. O banco local
continua com o nome `performlab` (`npm run db:start`) para não perder os dados
de quem já usa, e o endereço da Vercel só muda se o projeto for renomeado lá.

## Apresentação (landing page)

A apresentação do app fica em `/conheca` (`app/conheca/page.tsx` e
`components/landing/`) e abre sem login. Quem acessa a raiz `/` sem estar
logado vai para ela; quem está logado continua indo para o Painel. As fotos
de esportes são do [Unsplash](https://unsplash.com/license) (licença gratuita)
e as telas do app (`tela-*.webp`, com dados de exemplo) ficam em
`public/landing/`. A imagem que aparece ao compartilhar o link é
`app/opengraph-image.png`.

## Rodando localmente

```bash
cp .env.example .env   # só na primeira vez
npm install
npm run dev
```

O `npm run dev` faz, nesta ordem (script `predev`):

1. sobe o Postgres local do Prisma (`prisma dev`, instância `performlab`, porta 51214) em segundo plano;
2. aplica as migrações pendentes (`prisma migrate deploy`);
3. gera o Prisma Client em `generated/prisma`;
4. inicia o Next em http://localhost:3000.

O banco continua rodando em segundo plano depois que você para o Next.
Para desligar: `npm run db:stop`. Para checar a conexão: http://localhost:3000/api/health.

## Design System

A página `/design-system` (para contas ADMIN ou CURATOR) mostra os tokens com o valor atual e todos os componentes funcionando.

| Onde | O que fica |
| --- | --- |
| `app/globals.css` | Tokens: cores, fontes, cantos, sombras, alturas, camadas e duração |
| `components/ui/` | Peças básicas: botão, campo, cartão, selo, janela, menu, abas, progresso |
| `components/app/` | Peças do Prime Atleta: `Notice`, `FormField`, `GoalProgress`, `StatCard`, `ChoiceButton`, `FilterChip`, `Disclosure`, `PageHeader`, `EmptyState`, `ActionRow`, `AthleteAvatar`, `SidebarButton`, `EntryLayout` |
| `ios/PrimeAtletaSync/Theme.swift` e `Components.swift` | As mesmas cores e peças no app do iPhone |

Regras: variação nova entra no componente, não na tela; cor vem do token; link com cara de botão é `ButtonLink`; tudo que se toca tem 44px de área; estado leva ícone ou texto. `lib/design-system.test.ts` falha quando uma tela usa código de cor solto ou refaz a altura de botão e campo, ou desenha um `<button>` próprio.

## Banco de dados

| Script | O que faz |
| --- | --- |
| `npm run db:start` | Sobe o Postgres local |
| `npm run db:stop` | Para o Postgres local |
| `npm run db:migrate -- --name <nome>` | Cria uma migração depois de mudar `prisma/schema.prisma` |
| `npm run db:seed` | Insere o catálogo de exercícios e os treinos A/B/C da primeira conta (`lib/default-plan.ts`) |
| `npm run auth:owner` | Cria a conta do dono (e-mail e senha) ou troca a senha dela |
| `npm run exercises:import` | Importa o free-exercise-db como rascunhos do catálogo (`--dry-run` para simular) |
| `npm run db:studio` | Abre o Prisma Studio para ver os dados |
| `npm run db:reset` | Apaga e recria o banco local (perde os dados) |

O Prisma 7 não gera o client nem roda o seed sozinho depois de `migrate dev`:
o `npm run dev` gera o client, e o seed é manual.

### Banco de exercícios

O catálogo fica em `lib/exercises` (catálogos de músculos, equipamentos e
tags, exercícios padrão, regra de visibilidade e importação). Exercícios
oficiais (`userId` nulo) só aparecem para o atleta com `status = APPROVED`.
O `npm run exercises:import` traz os 887 exercícios do
[free-exercise-db](https://github.com/yuhonas/free-exercise-db) (domínio
público, sem as fotos) como `DRAFT`, em inglês, para a curadoria traduzir,
completar e aprovar. Pode rodar de novo: só atualiza rascunhos não revisados.

O `npm run exercises:drafts` aplica os rascunhos em português de
`lib/exercises/curation` (146 exercícios de academia e futebol: tradução,
para que serve, execução, dicas, erros, tags, cuidados e progressões). Eles
passam de `DRAFT` para `IN_REVIEW`. Pode rodar de novo: não mexe no que já foi
revisado (`--dry-run` só mostra o relatório; `--force` reaplica nos que ainda
estão em revisão).

A tela `/curadoria` lista o catálogo oficial por status, com busca. Em cada
exercício dá para editar os campos e aprovar, arquivar ou devolver para
revisão. Só contas `ADMIN` ou `CURATOR` acessam; a conta do dono
(`npm run auth:owner`) já é `ADMIN`, e o card “Curadoria de exercícios”
aparece em `/atleta`. Para liberar outro profissional, mude o papel dele no
banco: `UPDATE users SET role = 'CURATOR' WHERE email = '...';`.

### Organização

- `prisma/schema.prisma`: modelos.
- `lib/db.ts`: cliente Prisma (com o adapter `@prisma/adapter-pg`). Só os serviços importam.
- `lib/services/*`: regras de negócio e consultas.
- `app/api/*`: rotas HTTP que chamam os serviços.

### API

As telas leem pelos serviços (componentes de servidor) e gravam pela API.
Todas as rotas respondem JSON; erros vêm como `{ error, issues? }`.

| Rota | Métodos | O que faz |
| --- | --- | --- |
| `/api/health` | GET | Confere a conexão com o banco |
| `/api/dashboard` | GET | Números do Painel |
| `/api/evolution` | GET | Força, recordes, medidas e frequência |
| `/api/athlete` | GET, PATCH | Perfil e zonas de FC |
| `/api/check-ins` | GET, POST | Check-in diário (um por dia; `?date=YYYY-MM-DD`) |
| `/api/measurements` | GET, POST | Medidas corporais (uma por dia) |
| `/api/exercises` | GET | Catálogo de exercícios |
| `/api/exercises/:id` | GET | Exercício pronto para a tela de registro |
| `/api/templates` | GET | Treinos-modelo (A, B, C) |
| `/api/workouts/today` | GET | Treino planejado de hoje (`?templateId=`) |
| `/api/sessions` | GET, POST | Histórico e registro de treinos (o POST já tenta ligar ao Strava) |
| `/api/sessions/:id/strava` | GET, POST, DELETE | Atividades candidatas, vincular (automático ou `{ activityId }`) e desfazer |
| `/api/strava` | GET, POST, DELETE | Situação da conexão, ligar treinos dos últimos 3 dias, desconectar |
| `/api/curadoria/:id` | PUT | Salva os campos de um exercício oficial (ADMIN e CURATOR) |
| `/api/curadoria/:id/status` | POST | Aprova, arquiva ou devolve para revisão (`{ status }`) |
| `/api/active-recovery` | POST, DELETE | Registro rápido de recuperação ativa hoje (`{ id, min, kind }`) e desfazer (`?id=`) |
| `/api/auth/*` | | Rotas do Better Auth (entrar, cadastrar, sair) |

## Login

O login é com Google ou com e-mail e senha, pelo [Better Auth](https://better-auth.com).
A sessão fica no Postgres (tabela `auth_sessions`) e o navegador guarda só o
cookie.

- `proxy.ts` manda para `/entrar` quem não tem o cookie de sessão (e responde 401
  nas rotas da API). A checagem de verdade é no servidor: `lib/services/session.ts`
  valida a sessão, e todos os serviços leem o usuário por `getCurrentAthlete()`.
- **Google**: "Continuar com Google" em `/entrar` e `/cadastro` cria a conta na
  primeira vez (o Google já confirma o e-mail). Se já existe uma conta com o
  mesmo e-mail e verificada (como a do `auth:owner`), o Google é ligado a ela.
  Só aparece com `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` no `.env`.
- `/cadastro` só aceita contas novas por e-mail e senha com `SIGNUP_ENABLED="true"`.
- Conta nova passa primeiro por `/boas-vindas`: perfil do atleta (dá para pular)
  e criação dos treinos A/B/C e da semana-modelo (`lib/default-plan.ts`). Até
  concluir, as páginas mandam para lá (`users.onboardedAt` vazio).
- Ficam fora do login: `/api/health` (verificação do banco) e
  `/api/health/import` (webhook do iPhone, protegido por token).

### Primeira conta

```bash
# .env
BETTER_AUTH_SECRET="..."   # gere com: openssl rand -base64 32
BETTER_AUTH_URL="http://localhost:3000"

OWNER_EMAIL="voce@exemplo.com" npm run auth:owner   # pede a senha
```

O `auth:owner` dá e-mail e senha ao atleta que já existia antes do login (os
treinos, check-ins e dados do Saúde continuam nele). Num banco vazio, cria a
conta. Rodar de novo só troca a senha.

### Google

1. Em https://console.cloud.google.com/apis/credentials, crie um **ID do cliente
   OAuth** do tipo **Aplicativo da Web** (antes, configure a tela de consentimento
   com o nome Prime Atleta).
2. Em **URIs de redirecionamento autorizados**, adicione
   `http://localhost:3000/api/auth/callback/google` e
   `https://front-performlab-app.vercel.app/api/auth/callback/google`.
3. Copie o ID e a chave secreta para `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`
   (no `.env` e na Vercel).

## Strava (opcional)

O Strava não faz parte do login: é uma conexão opcional na tela **Atleta**,
para quem já entrou. Os tokens OAuth ficam na tabela `strava_tokens` (o access
token vale ~6 h e é renovado sozinho; o Strava troca o refresh token a cada
renovação). Cada conta do Strava fica ligada a um só usuário.

A conexão é um OAuth próprio, separado do Better Auth:

1. **Conectar com o Strava** abre `/api/integrations/strava/connect`, que grava
   um `state` aleatório num cookie e manda para a autorização do Strava;
2. o Strava volta em `/api/integrations/strava/callback`, que confere o `state`,
   troca o código pelos tokens e volta para `/atleta?strava=conectado`.

Sem `AUTH_STRAVA_ID` e `AUTH_STRAVA_SECRET` o app funciona normalmente, só sem o Strava.

### Criar o app no Strava (uma vez)

1. Abra https://www.strava.com/settings/api e crie o app (precisa da assinatura Strava).
2. Em **Authorization Callback Domain**, coloque `localhost` (em produção, o domínio da Vercel, ex.: `front-performlab-app.vercel.app`, sem `https://`).
3. Copie o **Client ID** e o **Client Secret** para o `.env`:

```bash
AUTH_STRAVA_ID="12345"
AUTH_STRAVA_SECRET="..."
```

### Vínculo do treino com a atividade

- **Iniciar treino** grava o horário de início; **Finalizar** grava o fim. Ao salvar, o app procura no
  Strava uma atividade com início a até 15 min do treino, ou que se sobreponha a pelo menos 50% dele,
  e de tipo compatível (academia: WeightTraining, Workout...). Só liga sozinho quando há uma única
  candidata.
- Como o Watch costuma mandar a atividade para o Strava depois, a tela **Atleta** tem
  "Ligar treinos dos últimos 3 dias" e, por sessão, "Escolher atividade" para escolher na mão.
- Depois do vínculo, a descrição da atividade ganha um bloco como este (o texto que já estava lá é mantido):

```
Prime Atleta #PA-0142 · Treino C
Agachamento livre 2x8 72,5kg, 1x6 75kg
Prancha lateral 2x45s E/D
RPE 8 · 58 min · carga 464 UA
```

- O Prime Atleta guarda só o ID da atividade. Desfazer o vínculo tira o bloco da descrição.
- O webhook do Strava (vínculo sem apertar nada) precisa de URL pública e entra com o deploy.
- A URL base da API muda para `https://api-v3.strava.com` em 04/01/2027: basta trocar
  `STRAVA_API_BASE_URL` no `.env`.

### Dados do Strava

A política da API do Strava não permite guardar dados das atividades por mais
de 7 dias. O banco guarda de forma permanente só o que o atleta digita (treinos,
séries, cargas, RPE, check-ins, medidas) e o ID da atividade/atleta no Strava.

Os números do Strava (FC, tempo, esforço relativo, distância, velocidade e
sprints) passam pela tabela `strava_cache` (`lib/services/strava-data.ts`):

- a lista de atividades vale 15 min e os números de cada atividade, 24 h;
- antes de cada leitura, tudo o que tiver mais de 7 dias é apagado;
- se o Strava falhar, a tela mostra o aviso e o resto do app continua.

Onde aparecem:

- **Painel:** linha "Strava · últimos 7 dias" (tempo em atividade, esforço relativo
  comparado aos 7 dias anteriores, FC média e futebol em km/sprints) e, em
  "Últimas sessões", os números da atividade ligada a cada treino.
- **Evolução:** "Futebol · por jogo" com as atividades *Soccer* do Strava no
  período, distância média por jogo e velocidade máxima.

Sprints e arrancadas saem do stream `velocity_smooth`, só em cálculo (nada no
banco), em `lib/services/effort.ts`:

- **Sprint:** pelo menos 2 s acima de 80% do pico do jogo (maior velocidade
  mantida por 2 s), nunca abaixo de 18 km/h. Novo sprint só depois de 3 s.
- **Arrancada:** aceleração ≥ 2 m/s².
- **GPS falhou:** se a gravação tem buracos na maior parte do tempo ou média
  abaixo de 1,8 km/h (celular no banco, relógio sem GPS), sprints e arrancadas
  ficam "—" em vez de 0.

## Sono e recuperação (Apple Health)

O jeito automático é o app **Prime Atleta** do iPhone (pasta [ios/](ios/README.md)), que também mostra o resumo do dia e registra água sem internet:
ele lê o Apple Health no iPhone e envia sozinho para `POST /api/health/import`,
com um código por aparelho criado em **Atleta › App do iPhone** (tabela
`sync_devices`, rotas em `/api/devices`). Instalação grátis pelo Xcode no
próprio iPhone em [ios/README.md](ios/README.md).

Sem o app: exporte um JSON no app Health Auto Export (iPhone) com sono, VFC, FC de repouso,
VO2máx e peso e envie no card **Apple Health** da tela Atleta. A automação do app
(assinatura paga) também funciona, por `POST /api/health/import` com
`HEALTH_IMPORT_TOKEN`. Passo a passo em [docs/apple-health.md](docs/apple-health.md).

## Prontidão (cálculos)

A nota de 0 a 100 e o veredito do dia (treinar forte, treinar leve ou
descansar) são calculados em [lib/readiness.ts](lib/readiness.ts), sem IA: VFC
da noite (média de 7 dias contra a faixa normal do atleta), FC de repouso e sono
contra as médias pessoais, check-in, ACWR, monotonia e strain. A matemática, os
limites e as referências estão no documento
[Prime Atleta: cálculos da Prontidão](https://claude.ai/artifact/EzeQpmNgtTfuWYFqUSo7Ud).
Mudou uma regra, atualize o documento. Testes: `npm test`.

### Recuperação ativa

Yoga, alongamento, mobilidade, respiração e caminhada leve têm uma meta semanal
própria, como a água, em [lib/active-recovery.ts](lib/active-recovery.ts): 60 min
por semana, mais 20 por jogo, 15 por treino bem mais pesado que o normal, 15 com
dívida de sono e 15 com ACWR acima de 1,3 (teto de 150). Não entra na nota da
Prontidão e fica fora da carga (ACWR, monotonia, strain). As evidências estão em
[Yoga, alongamento e mobilidade na Prontidão](https://claude.ai/artifact/RZf3X5qWo4m3p4MvgNYzCY).

## Resumos semanais

Em **Atleta → Resumos semanais**, cada semana fechada (segunda a domingo) vira uma
apresentação em tela cheia: placar, dia a dia, ganhos, evolução, corpo, perdas,
aprendizados, nota, palavra do treinador e as missões da próxima semana. No fim,
o atleta gera a imagem para o Stories no próprio aparelho.

A análise é calculada na hora, sem IA, com os dados do atleta logado:
[lib/services/weekly-summary.ts](lib/services/weekly-summary.ts) busca no banco e
[lib/weekly-summary.ts](lib/weekly-summary.ts) aplica as regras. A nota soma
Treino (30), Carga (25), Recuperação (25) e Hábitos (20); pilar sem dados fica
fora da conta, e com menos de dois pilares medidos não há nota. Dados vindos do
Strava não entram, porque só podem ficar guardados por 7 dias. A imagem para
compartilhar não mostra perdas nem dados do corpo. Testes: `npm test`.
