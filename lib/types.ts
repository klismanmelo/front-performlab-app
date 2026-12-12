export type Trend = "up" | "down" | "flat"

export type StatCardData = {
  label: string
  value: string
  unit?: string
  hint: string
  trend?: Trend
}
