# Prime Atleta no iPhone

App do Prime Atleta para iPhone (na tela inicial aparece como **Prime Atleta**;
o projeto no Xcode continua `PrimeAtletaSync`). Ele faz cinco coisas:

1. **Tela Hoje, para consulta rápida:** prontidão do dia e veredito (treinar
   forte, leve ou descansar), veredito do jogo quando há jogo marcado, carga da
   semana (ACWR e as últimas 8 semanas), o cartão "Sono e recuperação" (noite,
   estágios, VFC e FC de repouso, como no site) e os últimos treinos. Os
   números vêm prontos do servidor, do mesmo cálculo do Painel. Os cartões de
   Sono e de Água têm o ícone de compartilhar: o adesivo do Stories é desenhado
   no próprio iPhone (PNG transparente para colar no Instagram).
2. **Água:** botões de +250, +500 e +750 mL (e outros tamanhos em Detalhes),
   com desfazer. Funciona **sem internet**: o copo entra na conta na hora e
   vai para o servidor quando a internet voltar, sem duplicar.
3. **Recuperação ativa:** minutos de yoga, alongamento, mobilidade e
   caminhada leve na semana contra a meta (que sobe com jogos, treino pesado,
   sono em dívida e carga), a sugestão de hoje e botões de +10, +15 e +20 min.
   O yoga do Watch entra sozinho. O registro precisa de internet.
4. **Treino (personalizado e intervalado):** na aba Treino, monte e registre o seu treino como
   no site: nome, cronômetro, exercícios da biblioteca (ou criados na hora),
   séries com reps e carga ou tempo, RPE, duração, energia, dor, equipamento e
   notas. Dá para salvar como modelo ("meu treino"). Funciona **sem internet**.
   A mesma aba tem o intervalado com timer: o treino de
   resistência vai e volta 10 m (6 rounds de 10/10, 20/20 e 30/120 s). O timer
   conta tiros e descansos em tela cheia, com bipe, vibração e voz ("Corre!",
   "Descansa") por cima da música e no silencioso. No fim, escolha o RPE e
   salve. Funciona **sem internet**: o treino fica no iPhone e vai para o Prime
   Atleta junto com o Apple Health.
5. **Sincronização do Apple Health:** sono, VFC, FC de repouso, VO2máx, peso,
   água e os treinos do Apple Watch (com FC minuto a minuto) vão sozinhos para
   o Prime Atleta.

O app completo continua sendo o site: check-in, os treinos do plano, marcar
jogo, histórico e evolução ficam lá. O app tem um atalho "Abrir o Prime Atleta
completo" no fim da tela Hoje.

```
Apple Watch ──► app Saúde (iPhone) ──► app Prime Atleta ──► POST /api/health/import ──► Painel
                                         │  ▲
                 água (fila offline) ────┤  └── GET /api/mobile/summary (tela Hoje)
             treinos (fila offline) ─────┘
                 POST/DELETE /api/mobile/water
                 POST /api/mobile/intervals
                 GET /api/mobile/exercises
                 POST /api/mobile/workouts
                 POST/DELETE /api/mobile/active-recovery
```

Não precisa de app no relógio: o Watch já grava tudo no Saúde do iPhone.

## Atualizar o app que já está no seu iPhone

Já instalou a versão anterior (PA Sync)? Não precisa conectar de novo: o
endereço e o código continuam guardados.

1. **Publique o site antes.** A tela Hoje e a água usam rotas novas do servidor
   (`/api/mobile/...`). Faça o deploy na Vercel (ou rode `npm run dev` no Mac)
   com esta versão. Sem isso o app abre, mas a tela Hoje avisa que o servidor
   ainda não tem a função.
2. No Mac, atualize o código: `git pull` na pasta do projeto.
   - Se o git reclamar de `project.pbxproj` (você trocou Team e Bundle
     Identifier no Xcode), rode `git checkout -- ios/PrimeAtletaSync.xcodeproj`,
     `git pull` de novo e refaça o passo 3 de "Instalar" abaixo (Team e Bundle
     Identifier). Use **o mesmo Bundle Identifier de antes**: assim o iPhone
     atualiza o app em vez de instalar outro, e a conexão continua.
3. Abra `ios/PrimeAtletaSync.xcodeproj`, ligue o iPhone no cabo, escolha ele no
   topo do Xcode e aperte ▶︎ (Run).
4. Se o Xcode mostrar erro de arquivo não encontrado, feche e abra o projeto de
   novo (os arquivos novos entram sozinhos, pela pasta sincronizada). Se
   persistir: **Product › Clean Build Folder** e ▶︎ de novo.

O nome no iPhone muda de "PA Sync" para "Prime Atleta". Em **Ajustes › Saúde ›
Acesso a Dados e Dispositivos**, o app também passa a aparecer como Prime Atleta.

## Instalar no seu iPhone (grátis, sem conta paga da Apple)

Precisa de: um Mac com Xcode 16 ou mais novo, um iPhone com iOS 17 ou mais novo
e o cabo.

1. Abra `ios/PrimeAtletaSync.xcodeproj` no Xcode.
2. Em **Xcode › Settings › Accounts**, entre com o seu Apple ID (o normal, gratuito).
3. Clique no projeto **PrimeAtletaSync** (barra da esquerda) › alvo
   **PrimeAtletaSync** › aba **Signing & Capabilities**:
   - **Team:** escolha "Seu Nome (Personal Team)".
   - **Bundle Identifier:** troque `com.primeatleta.sync` por algo só seu,
     por exemplo `com.seunome.primeatleta.sync` (a conta gratuita exige um
     identificador que ninguém usou).
   - Confira se aparece a capacidade **HealthKit** com **Background Delivery**
     marcado. Se não aparecer, clique em **+ Capability** e adicione HealthKit
     e Background Modes (marque "Background fetch").
4. No iPhone: **Ajustes › Privacidade e Segurança › Modo de Desenvolvedor** e
   ative (o iPhone reinicia). Essa opção só aparece depois que o iPhone é
   conectado ao Mac com o Xcode aberto.
5. Ligue o iPhone no cabo, escolha ele no topo do Xcode e aperte ▶︎ (Run).
6. Na primeira vez, o iPhone bloqueia o app. Vá em **Ajustes › Geral › VPN e
   Gerenciamento de Dispositivos**, toque no seu Apple ID e em **Confiar**.

**Validade de 7 dias.** Com a conta gratuita, o app para de abrir 7 dias depois
de instalado. Para renovar, ligue o iPhone no Mac e aperte ▶︎ de novo. A conexão
e os dados ficam guardados.

## Conectar ao Prime Atleta

O iPhone precisa alcançar o servidor:

- **Site publicado (Vercel):** use o endereço https normal.
- **Servidor no seu Mac (`npm run dev`):** o iPhone tem que estar no mesmo
  Wi-Fi. O endereço é `http://<IP-do-Mac>:3000` (descubra o IP com
  `ipconfig getifaddr en0`). `localhost` não funciona no iPhone. Na primeira
  vez o iPhone pergunta se o app pode acessar a rede local: permita.

Depois:

1. No Prime Atleta, abra **Atleta › App do iPhone** e toque em **Conectar iPhone**.
2. Abrindo o site no próprio iPhone, toque em **Abrir no app Prime Atleta**:
   o app recebe o endereço e o código sozinho. No Mac, copie o endereço e o
   código e cole nos campos do app.
3. O app pede acesso ao Saúde. Libere tudo (dá para mudar depois em
   **Ajustes › Saúde › Acesso a Dados e Dispositivos › Prime Atleta**).
4. O primeiro envio manda os últimos 45 dias, para o Painel já ter a sua média.

Cada aparelho tem o próprio código. Para desligar um iPhone, remova-o na tela
Atleta: o código deixa de valer na hora.

## Como funciona

### Tela Hoje

- Ao abrir o app (e ao puxar a tela para baixo), ele baixa o resumo de
  `GET /api/mobile/summary`, com o mesmo token do aparelho. O servidor monta o
  resumo a partir do Painel (`lib/services/mobile.ts` chama `getDashboard`):
  prontidão, veredito, ACWR, água e jogo saem do mesmo cálculo do site.
- O último resumo fica guardado no iPhone. Sem internet, o app abre com ele e
  avisa de quando são os dados.
- O app só lê: não muda nada no servidor além da água, da recuperação ativa e
  dos treinos.

### Água sem internet

- Cada toque vira um registro com um **id gerado no iPhone** e a **hora do
  copo**, gravado numa fila no próprio iPhone antes de qualquer envio.
- A fila vai em ordem para `POST /api/mobile/water` quando há internet: logo
  depois do toque, ao abrir o app, quando a internet volta e na atualização em
  segundo plano. Um registro só sai da fila quando o servidor confirma.
- **Sem duplicar:** se a resposta se perder e o app reenviar, o servidor vê o
  mesmo id e ignora. O copo cai no dia em que foi tomado (fuso de São Paulo),
  mesmo que chegue no dia seguinte. Registros de mais de 7 dias são recusados.
- **Desfazer:** se o copo ainda está na fila, só sai dela; se já foi enviado,
  entra na fila um "apagar" (`DELETE /api/mobile/water`).
- Os copos esperando internet aparecem com uma nuvem. O total do dia segue a
  regra do site: o maior entre os registros do app e a água do Saúde, nunca a
  soma.
- Desconectar o iPhone apaga a fila: o app avisa antes se há copos não enviados.

### Treino intervalado sem internet

- O protocolo (rounds, tiros e descansos) está no próprio app
  (`IntervalProtocol.swift`, cópia de `lib/intervals.ts`), então o timer abre
  e roda sem internet.
- **O tempo sai do relógio**, não de uma contagem: travar a tela ou trocar de
  app não atrasa o timer. A tela fica acesa durante o treino. Se o app for para
  segundo plano, as próximas trocas viram notificações (o app pede permissão no
  primeiro treino). Até fechar o app no meio do treino não perde nada: ao abrir
  de novo, o timer volta no ponto certo.
- **Pausar**, **Pular descanso** (tiro não se pula) e **Encerrar** (vale o que
  foi feito: os tiros completos e o que deu do tiro interrompido).
- Ao salvar, o treino vira um registro com **id gerado no iPhone**, gravado
  numa fila no aparelho antes de qualquer envio. A fila vai para
  `POST /api/mobile/intervals` **junto com cada envio do Apple Health**, ao
  abrir o app, quando a internet volta e na atualização em segundo plano. O
  servidor ignora o mesmo id reenviado. A aba Treino mostra o que já foi e o
  que está esperando internet.
- No Prime Atleta vira uma sessão de cardio com cada tiro como série (em
  segundos), carga = duração × RPE, e cumpre o planejado do dia que fala em
  intervalado. Como a sessão tem o horário real do timer, se você também gravou
  no Apple Watch, o treino do Watch se liga a ela sozinho (FC e calorias do
  Watch, RPE e tiros do timer) e não conta duas vezes.

### Treino personalizado sem internet

- É o mesmo treino personalizado do site (`/treino?livre=1`): a série com reps,
  tempo ou distância preenchidos conta como feita. Os números da última vez
  aparecem apagados; toque na seta ao lado da série para repetir.
- A biblioteca de exercícios vem de `GET /api/mobile/exercises` e fica guardada
  no iPhone. Exercício criado sem internet vai só com o nome: o servidor cria
  ou usa o que já existe com esse nome.
- **Meus treinos:** os treinos salvos no site ("Qual treino hoje?") vêm na mesma
  resposta e abrem prontos, com a meta e os números da última vez. Os treinos
  de academia feitos sem modelo nos últimos 90 dias também aparecem, para
  repetir. Um treino feito a partir de um modelo cumpre o planejado do dia.
- O treino em andamento é gravado a cada mudança. Fechar a tela ou o app não
  perde nada: a aba Treino mostra **Continuar treino**. Depois de 15 min sem
  anotações o cronômetro pausa sozinho, como no site.
- Ao salvar, o treino entra numa fila com um **id gerado no iPhone** e vai para
  `POST /api/mobile/workouts` nos mesmos momentos do intervalado. O servidor
  ignora o mesmo id reenviado. Se ele recusar um treino, o treino continua na
  lista com o motivo, até você apagar.

### Apple Health

- **Quando envia:** o app pede ao Saúde para ser acordado quando chega dado
  novo (logo depois de um treino e, para sono, VFC e FC de repouso, em geral de
  hora em hora). Há também uma atualização em segundo plano a cada ~3 h e um
  envio sempre que o app é aberto. Quem decide a hora exata é o iOS.
- **O que envia:** desde o último envio que deu certo, menos 2 dias (o sono e a
  VFC chegam atrasados). Reenviar é seguro: o servidor atualiza, não duplica.
- **Formato:** o mesmo JSON do Health Auto Export
  (`lib/services/apple-health.ts`), então o servidor usa o mesmo leitor.
- **Segurança:** o código fica no Keychain do iPhone e no servidor só o hash
  dele (`sync_devices`). O app só lê o Saúde, nunca grava.

## Limitações conhecidas

- Com o iPhone bloqueado o Saúde fica trancado. Se o iOS acordar o app nessa
  hora, o envio falha e é refeito na próxima vez.
- Fechar o app deslizando para cima, ou ligar o Modo de Pouca Energia, reduz os
  envios em segundo plano até o app ser aberto de novo.
- A conta gratuita não tem notificações push nem TestFlight. Para distribuir a
  outros atletas, é preciso o Apple Developer Program (US$ 99/ano), que libera
  o TestFlight.
- O servidor local em `http://` só é aceito porque o `Info.plist` libera
  (`NSAllowsArbitraryLoads`). Antes de publicar na App Store, use só https e
  tire essa liberação.

## Se o Xcode não abrir o projeto

O projeto usa pastas sincronizadas (Xcode 16+). Numa versão mais antiga, crie
um projeto novo (**File › New › Project › iOS App**, SwiftUI, nome
`PrimeAtletaSync`), apague os arquivos `.swift` que ele cria, arraste os
arquivos da pasta `PrimeAtletaSync/` para dentro e:

- em **Signing & Capabilities**, adicione **HealthKit** (com Background
  Delivery) e **Background Modes** (Background fetch);
- em **Info**, adicione as chaves de `Config/Info.plist` e a
  `NSHealthShareUsageDescription` (texto do pedido de acesso ao Saúde).
