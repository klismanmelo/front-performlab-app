/** Cor de cada tipo de sessão nas listas (a mesma dos gráficos). */
const colors: Record<string, string> = {
  GYM: "bg-primary",
  FOOTBALL: "bg-football",
  RECOVERY: "bg-recovery",
}

export const sessionColor = (kind: string) => colors[kind] ?? "bg-run"
