import type { Metadata, Viewport } from "next"
import { Geist, Space_Grotesk } from "next/font/google"

import { AppShell } from "@/components/app/app-shell"
import { ShellSwitch } from "@/components/app/shell-switch"
import { Toaster } from "@/components/ui/toast"
import { sidebarInitScript } from "@/lib/sidebar"
import { cn } from "@/lib/utils"
import "./globals.css"

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" })
const display = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
})

export const metadata: Metadata = {
  title: {
    default: "Prime Atleta",
    template: "%s · Prime Atleta",
  },
  description: "Performance para quem pratica mais de um esporte",
  // A imagem dos links compartilhados é app/opengraph-image.png.
  openGraph: { siteName: "Prime Atleta", locale: "pt_BR", type: "website" },
  twitter: { card: "summary_large_image" },
  appleWebApp: {
    capable: true,
    title: "Prime Atleta",
    statusBarStyle: "black-translucent",
  },
}

export const viewport: Viewport = {
  themeColor: "#0b0f10",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={cn("dark antialiased", geist.variable, display.variable)}
      // O script abaixo põe data-sidebar no <html> antes da hidratação.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: sidebarInitScript }} />
      </head>
      <body className="min-h-dvh bg-background font-sans">
        <Toaster>
          <ShellSwitch shell={<AppShell>{children}</AppShell>}>{children}</ShellSwitch>
        </Toaster>
      </body>
    </html>
  )
}
