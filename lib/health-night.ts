/*
 * Datas da noite no Apple Health, sem banco (testável à parte).
 */

/** Instante e hora local ("YYYY-MM-DD HH:mm:ss" no relógio do iPhone). */
export type WallTime = { instant: Date; local: string }

/**
 * Dia ao qual uma noite pertence: o dia local em que ela terminou, contando
 * que tudo o que acaba depois das 18h já é da noite seguinte.
 */
export function wakeDayKey(end: WallTime) {
  const naive = new Date(`${end.local.replace(" ", "T")}Z`)
  return new Date(naive.getTime() + 6 * 3600_000).toISOString().slice(0, 10)
}

/** Folga antes do início e depois do fim do sono ao separar a VFC da noite. */
const NIGHT_MARGIN_MS = 30 * 60_000

/**
 * Dia da noite em que uma leitura de VFC foi feita, ou null se foi de dia.
 *
 * Os estudos medem a VFC dormindo ou ao acordar, sempre na mesma condição
 * (Plews 2013, Buchheit 2014); o Apple Watch mede várias vezes ao dia, inclusive
 * em movimento. Com o sono no envio, vale a janela do sono (±30 min). Sem ele,
 * vale a leitura entre 21h e 10h, que pertence à noite que acaba naquela manhã.
 */
export function nightHrvKey(
  when: WallTime,
  sleepOf: (key: string) => { sleepStart: Date | null; sleepEnd: Date | null } | null
) {
  const key = wakeDayKey(when)
  const sleep = sleepOf(key)
  if (sleep?.sleepStart && sleep.sleepEnd) {
    const t = when.instant.getTime()
    const inside = t >= sleep.sleepStart.getTime() - NIGHT_MARGIN_MS && t <= sleep.sleepEnd.getTime() + NIGHT_MARGIN_MS
    return inside ? key : null
  }
  const hour = Number(when.local.slice(11, 13))
  return hour >= 21 || hour < 10 ? key : null
}
