# PerformLab

Gerenciamento de performance para academia + futebol. Next.js 16, React 19,
Tailwind 4, Prisma ORM 7 e PostgreSQL.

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

## Banco de dados

| Script | O que faz |
| --- | --- |
| `npm run db:start` | Sobe o Postgres local |
| `npm run db:stop` | Para o Postgres local |
| `npm run db:migrate -- --name <nome>` | Cria uma migração depois de mudar `prisma/schema.prisma` |
| `npm run db:seed` | Insere o catálogo de exercícios e um atleta local |
| `npm run db:studio` | Abre o Prisma Studio para ver os dados |
| `npm run db:reset` | Apaga e recria o banco local (perde os dados) |

O Prisma 7 não gera o client nem roda o seed sozinho depois de `migrate dev`:
o `npm run dev` gera o client, e o seed é manual.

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
| `/api/sessions` | GET, POST | Histórico e registro de treinos |

Sem login por enquanto: o app usa um único atleta local (`getCurrentAthlete`).

### Dados do Strava

A política da API do Strava não permite guardar dados das atividades por mais
de 7 dias. O banco guarda só o que o atleta digita (treinos, séries, cargas,
RPE, check-ins, medidas) e o ID da atividade/atleta no Strava; distância,
sprints e FC são buscados na API quando necessário.
