# Sono e recuperação pelo Apple Health

O Prime Atleta recebe do Apple Health, pelo app **Health Auto Export** (iPhone), o
sono (AutoSleep ou Apple Watch), a VFC, a FC de repouso, o VO2máx e o peso. Esses
dados alimentam a prontidão do Painel, o card "Sono e recuperação" e os gráficos
da Evolução.

> **Jeito automático:** o app Prime Atleta Sync (pasta `ios/`) faz tudo isto
> sozinho, sem Health Auto Export. Veja [ios/README.md](../ios/README.md). Esta
> página descreve a importação pelo Health Auto Export, que continua funcionando.

```
AutoSleep / Apple Watch ──► Apple Health ──► Health Auto Export ──► arquivo JSON ──► aba Atleta
                                                               └──► automação REST API (Premium) ──► /api/health/import
```

## Jeito principal: exportação manual (sem assinatura)

1. No Health Auto Export, toque em **Export**, escolha o formato **JSON** e marque
   Sono, Variabilidade da Frequência Cardíaca, Frequência Cardíaca em Repouso,
   VO2 Máx, Peso e Água. Inclua também os **Workouts** (treinos do Watch).
2. Deixe **Summarize Data** ligado (agrupado por dia) e escolha o período (os
   últimos 7 ou 30 dias, por exemplo).
3. Salve o arquivo em Arquivos.
4. Abra o Prime Atleta no Safari do iPhone (mesmo Wi-Fi do Mac,
   `http://<IP-do-Mac>:3000/atleta`), vá ao card **Apple Health**, escolha o
   arquivo e toque em **Importar**. Também dá para mandar o arquivo para o Mac
   (AirDrop) e importar pelo navegador do Mac.

Para ter sono, VFC e FC de repouso, durma com o Apple Watch e libere a leitura no
app Saúde (veja "No iPhone: AutoSleep" abaixo). Reenviar dias repetidos não duplica nada. Essa rota (`POST /api/apple-health/upload`)
fica atrás do login do Strava, como o resto do app, e não precisa de token.

## Opcional: automação (exige a assinatura do Health Auto Export)

### 1. No Mac: ligar a importação automática

1. Gere um token e coloque no `.env`:

   ```bash
   echo "HEALTH_IMPORT_TOKEN=\"$(openssl rand -hex 24)\"" >> .env
   ```

2. Reinicie o `npm run dev` (o servidor só lê o `.env` ao subir).
3. Descubra o IP do Mac na rede Wi-Fi:

   ```bash
   ipconfig getifaddr en0
   ```

   O endereço da importação fica `http://<IP-do-Mac>:3000/api/health/import`.
   O iPhone precisa estar no mesmo Wi-Fi. Se o macOS perguntar se o `node` pode
   aceitar conexões, permita.

4. Teste sem o iPhone (dados inventados, dá para apagar depois):

   ```bash
   npx tsx scripts/health-sample.mts --days 10
   ```

### 2. No iPhone: AutoSleep

- Durma com o Apple Watch. Sem o relógio no pulso à noite não há sono, VFC
  noturna nem FC de repouso.
- No AutoSleep, deixe ligada a gravação do sono no app Saúde.
- No app Saúde, em Compartilhamento › Apps › Health Auto Export, libere a leitura
  de Sono, Variabilidade da Frequência Cardíaca, Frequência Cardíaca em Repouso,
  VO2 Máx e Peso.

### 3. No iPhone: automação do Health Auto Export

Em **Automations › New Automation › REST API**:

| Campo | Valor |
| --- | --- |
| URL | `http://<IP-do-Mac>:3000/api/health/import` |
| Headers | `Authorization` = `Bearer <seu HEALTH_IMPORT_TOKEN>` |
| Data Type | Health Metrics |
| Metrics | Sleep Analysis, Heart Rate Variability, Resting Heart Rate, VO2 Max, Weight & Body Mass, Dietary Water |
| Export Format | JSON |
| Summarize Data | Ligado |
| Time Grouping / Aggregation | Day |
| Date Range | Since Last Sync (ou Previous 7 Days) |
| Sync Cadence | a cada 1 h, por exemplo |

Use **Run Now** (ou uma exportação manual dos últimos 30 dias para a mesma URL)
para mandar o histórico e conferir. A resposta traz quantos dias entraram, por
exemplo `{"ok":true,"days":30,...}`. Reenviar o mesmo período não duplica nada.

Observações:

- A automação REST API pode exigir a assinatura do Health Auto Export.
- O iOS só deixa o app ler o Saúde com o iPhone desbloqueado, então a
  sincronização em segundo plano pode atrasar. Abrir o app força o envio.
- Depois do deploy, troque a URL pela do servidor (HTTPS) e use um token novo.

## Como os números são usados

- **Dia de cada noite**: a noite pertence ao dia em que você acordou.
- **Prontidão (0–100)**: VFC de hoje contra o seu normal de 28 dias, FC de
  repouso contra a média de 28 dias, sono (duração e eficiência) e o check-in
  (disposição e dor muscular). Sono, VFC e FC de repouso vêm só do Apple Health:
  o check-in não pede mais esses dados. O que faltar fica de fora do cálculo.
  VFC e FC de repouso só entram depois de 7 dias com leitura.
- **Alertas**: FC de repouso 5 bpm ou mais acima da média de 28 dias, 3 noites
  ruins seguidas (menos de 6 h ou eficiência abaixo de 85%) e VFC bem abaixo do
  normal.
- Os dados do Apple Health são seus e ficam guardados sem prazo (tabela
  `health_daily`), diferente dos dados do Strava.

## Treinos do Apple Watch

Quando a exportação traz os **Workouts**, cada treino vira uma linha em
`health_workouts` (duração, calorias ativas, distância, FC média/máxima/mínima,
intensidade, FC minuto a minuto e a queda da FC 1 minuto depois do fim). O
UUID do Apple Health identifica o treino, então reenviar o mesmo período só
atualiza. Ficam guardados sem prazo.

Nas telas eles entram junto com as atividades do Strava, sem diferenciar a
origem: "Atividades · últimos 7 dias" no Painel (tempo, FC média, futebol) e os
jogos de futebol na Evolução. Se o mesmo treino também está no Strava (os
horários se cruzam em pelo menos metade do treino mais curto), aparece uma vez
só, pela versão do Strava, que tem esforço relativo e sprints. Sem o Strava
conectado, os treinos do Watch preenchem esses números sozinhos.

O tipo vem do nome do treino no Saúde: Correr → Run, Caminhada → Walk,
Treinamento de Força → WeightTraining, Futebol → Soccer, e assim por diante.

## Água

A água registrada no app Saúde (direto, ou por apps como WaterMinder e Drink
Water) entra em `health_daily.waterMl`, somada por dia.

- **Meta diária**: 35 mL por kg do peso mais recente (entre 2 e 4,5 L; 3 L sem
  peso registrado), mais 500 mL em dia de treino e 750 mL em dia de jogo.
- **Painel**: card "Água" com o total de hoje, a meta, os últimos 7 dias e um
  aviso quando é dia de treino ou jogo e ainda falta água.
- **Evolução**: gráfico de litros por dia com a linha da meta.

Os números só mudam quando o JSON é enviado de novo, então para acompanhar o dia
vale reenviar a exportação de "hoje" (ou deixar a automação ligada).
