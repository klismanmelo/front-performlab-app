import Link from "next/link"
import { HeartPulseIcon, MoonIcon, TriangleAlertIcon } from "lucide-react"

import { InfoHint } from "@/components/app/info-hint"
import { SleepShareButton } from "@/components/compartilhar/share-buttons"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { formatNumber, formatSleep } from "@/lib/format"
import { hrvInfo, rhrInfo, sleepInfo, type MetricInfo } from "@/lib/metric-info"
import type { Recovery } from "@/lib/services/recovery"
import { cn } from "@/lib/utils"

const STAGES = [
  { key: "deep", label: "Profundo", color: "var(--sleep-deep)" },
  { key: "core", label: "Leve", color: "var(--sleep-light)" },
  { key: "rem", label: "REM", color: "var(--sleep-rem)" },
  { key: "awake", label: "Acordado", color: "var(--sleep-awake)" },
] as const

/** Sono da última noite, VFC e FC de repouso do Apple Health, com os alertas. */
export function SleepCard({ recovery }: { recovery: Recovery }) {
  const { lastNight, averages, today, latest, alerts, lastSync, hrv, sleep } = recovery

  if (!lastNight && !latest.hrv && !latest.rhr && today.hrv === null && today.rhr === null) {
    return (
      <Card className="mt-3 md:mt-4">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg font-bold">
            <MoonIcon className="size-4 text-muted-foreground" />
            Sono e recuperação
          </CardTitle>
          <CardDescription>
            Ainda sem dados do Apple Health. Exporte o JSON no Health Auto Export e envie na aba{" "}
            <Link href="/atleta" className="font-medium text-foreground underline underline-offset-4">
              Atleta
            </Link>{" "}
            para ver sono, VFC e FC de repouso aqui.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const stages = lastNight
    ? STAGES.map((s) => ({ ...s, minutes: lastNight[s.key] ?? 0 })).filter((s) => s.minutes > 0)
    : []
  const stageTotal = stages.reduce((a, s) => a + s.minutes, 0)
  const sleepDiff = lastNight && averages.sleep7 !== null ? lastNight.sleepMinutes - averages.sleep7 : null

  return (
    <Card className="mt-3 md:mt-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg font-bold">
          <MoonIcon className="size-4 text-muted-foreground" />
          Sono e recuperação
          <InfoHint
            info={sleepInfo(lastNight?.sleepMinutes ?? null, lastNight?.efficiency ?? null, averages.sleep7, sleep.target, sleep.personal)}
          />
        </CardTitle>
        <CardDescription>
          {lastNight ? lastNight.label : "Sem sono registrado"}
          {lastSync && ` · atualizado ${lastSync}`}
        </CardDescription>
        <div className="col-start-2 row-span-2 row-start-1 flex flex-col items-end gap-2 self-start justify-self-end">
          <Badge variant="outline">Apple Health</Badge>
          {lastNight && (
            <SleepShareButton
              data={{
                label: lastNight.label,
                dayKey: lastNight.key,
                sleepMinutes: lastNight.sleepMinutes,
                targetMinutes: sleep.target,
                efficiency: lastNight.efficiency,
                bedtime: lastNight.bedtime,
                wake: lastNight.wake,
                stages: { deep: lastNight.deep, core: lastNight.core, rem: lastNight.rem, awake: lastNight.awake },
                poor: lastNight.poor,
              }}
            />
          )}
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {alerts.length > 0 && (
          <ul className="flex flex-col gap-2" aria-label="Alertas de recuperação">
            {alerts.map((a) => (
              <li
                key={a}
                className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-foreground"
              >
                <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-warning" />
                {a}
              </li>
            ))}
          </ul>
        )}

        <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
          {lastNight ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
                <p className={cn("font-heading text-4xl font-bold tabular-nums", lastNight.poor && "text-warning")}>
                  {formatSleep(lastNight.sleepMinutes)}
                </p>
                <p className="pb-1 text-sm text-muted-foreground">
                  {lastNight.efficiency !== null && <>Eficiência {Math.floor(lastNight.efficiency)}% · </>}
                  {lastNight.bedtime && lastNight.wake && (
                    <>
                      {lastNight.bedtime} → {lastNight.wake}
                    </>
                  )}
                </p>
              </div>
              {stageTotal > 0 && (
                <div>
                  <div className="flex h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label="Estágios do sono">
                    {stages.map((s) => (
                      <span key={s.key} style={{ width: `${(s.minutes / stageTotal) * 100}%`, background: s.color }} />
                    ))}
                  </div>
                  <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {stages.map((s) => (
                      <li key={s.key} className="flex items-center gap-1.5">
                        <span className="size-2 rounded-full" style={{ background: s.color }} />
                        {s.label} {formatSleep(s.minutes)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                {averages.sleep7 !== null ? (
                  <>
                    Média de 7 dias: {formatSleep(averages.sleep7)}
                    {sleepDiff !== null && Math.abs(sleepDiff) >= 10 && (
                      <> ({sleepDiff > 0 ? "+" : "−"}{formatSleep(Math.abs(sleepDiff))})</>
                    )}
                  </>
                ) : (
                  "A média de 7 dias aparece depois de algumas noites."
                )}
                {lastNight.source && ` · fonte: ${lastNight.source}`}
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Nenhuma noite registrada. O AutoSleep só grava o sono no Apple Health quando você dorme com o
              Apple Watch.
            </p>
          )}

          <dl className="grid grid-cols-2 gap-3">
            <Metric
              label={hrv.source === "night" ? "VFC da noite (7d)" : "VFC (7d)"}
              info={hrvInfo(hrv.rolling, today.hrv, hrv.normal, hrv.source)}
              value={hrv.rolling !== null ? formatNumber(hrv.rolling, 0) : today.hrv !== null ? formatNumber(today.hrv, 0) : "—"}
              unit={hrv.rolling !== null || today.hrv !== null ? "ms" : undefined}
              hint={
                hrv.normal === null
                  ? latest.hrv
                    ? `Calibrando a faixa normal · última ${latest.hrv.value} ms em ${latest.hrv.day}`
                    : "Sem leitura"
                  : `Normal: ${formatNumber(hrv.normal.low, 0)}–${formatNumber(hrv.normal.high, 0)} ms${
                      today.hrv !== null ? ` · hoje ${formatNumber(today.hrv, 0)}` : ""
                    }`
              }
              warn={hrv.status === "low" || hrv.acuteDrop}
            />
            <Metric
              label="FC de repouso"
              info={rhrInfo(today.rhr, averages.rhrNormal)}
              value={today.rhr !== null ? formatNumber(today.rhr, 0) : "—"}
              unit={today.rhr !== null ? "bpm" : undefined}
              hint={
                today.rhr === null
                  ? latest.rhr
                    ? `Sem leitura hoje · última ${latest.rhr.value} bpm em ${latest.rhr.day}`
                    : "Sem leitura"
                  : averages.rhrNormal !== null
                    ? `Normal: ${averages.rhrNormal} bpm`
                    : "Calibrando a média (10 dias)"
              }
              warn={today.rhrDelta !== null && today.rhrDelta >= 5}
            />
          </dl>
        </div>
      </CardContent>
    </Card>
  )
}

function Metric({
  label,
  value,
  unit,
  hint,
  warn,
  info,
}: {
  info: MetricInfo
  label: string
  value: string
  unit?: string
  hint: string
  warn?: boolean
}) {
  return (
    <div className="rounded-lg bg-muted/50 p-3">
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <HeartPulseIcon className="size-3.5" />
        {label}
        <InfoHint info={info} className="-mr-1.5 ml-auto" />
      </dt>
      <dd className={cn("mt-1 font-heading text-2xl font-bold tabular-nums", warn && "text-warning")}>
        {value}
        {unit && <span className="ml-1 text-sm font-semibold">{unit}</span>}
      </dd>
      <dd className="text-xs text-muted-foreground">{hint}</dd>
    </div>
  )
}
