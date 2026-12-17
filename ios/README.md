# Prime Atleta Sync (iPhone)

App pequeno para iPhone que lê o Apple Health e envia sozinho para o Prime
Atleta: sono, VFC, FC de repouso, VO2máx, peso, água e os treinos do Apple
Watch (com FC minuto a minuto). Ele substitui a exportação manual do Health Auto
Export. O app principal continua sendo o site; este app só sincroniza.

```
Apple Watch ──► app Saúde (iPhone) ──► Prime Atleta Sync ──► POST /api/health/import ──► Painel
```

Não precisa de app no relógio: o Watch já grava tudo no Saúde do iPhone.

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
2. Abrindo o site no próprio iPhone, toque em **Abrir no app Prime Atleta Sync**:
   o app recebe o endereço e o código sozinho. No Mac, copie o endereço e o
   código e cole nos campos do app.
3. O app pede acesso ao Saúde. Libere tudo (dá para mudar depois em
   **Ajustes › Saúde › Acesso a Dados e Dispositivos › PA Sync**).
4. O primeiro envio manda os últimos 45 dias, para o Painel já ter a sua média.

Cada aparelho tem o próprio código. Para desligar um iPhone, remova-o na tela
Atleta: o código deixa de valer na hora.

## Como funciona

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
