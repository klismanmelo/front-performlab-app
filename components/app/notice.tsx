import { CircleCheckIcon, InfoIcon, OctagonAlertIcon, TriangleAlertIcon } from "lucide-react"

import { Alert } from "@/components/ui/alert"

const icons = {
  default: InfoIcon,
  info: InfoIcon,
  success: CircleCheckIcon,
  warning: TriangleAlertIcon,
  destructive: OctagonAlertIcon,
  recovery: InfoIcon,
}

/**
 * Recado dentro da tela. O tom traz o ícone junto, para o estado não depender
 * só da cor. Passe role="alert" (erro) ou role="status" quando ele aparece
 * depois de uma ação; recado que já nasce com a tela não leva role.
 */
export function Notice({
  tone = "default",
  icon: Icon = icons[tone],
  role,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Alert>, "variant"> & {
  tone?: keyof typeof icons
  icon?: React.ComponentType<{ "aria-hidden"?: boolean }>
}) {
  return (
    <Alert variant={tone} role={role} {...props}>
      <Icon aria-hidden />
      <div>{children}</div>
    </Alert>
  )
}
