import type { MetricInfo } from "./metric-info"

export type Trend = "up" | "down" | "flat"

export type StatCardData = {
  label: string
  value: string
  unit?: string
  hint?: string
  trend?: Trend
  /** Explicação do card (o "ⓘ" ao lado do título). */
  info?: MetricInfo
}
