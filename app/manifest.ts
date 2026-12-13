import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Prime Atleta",
    short_name: "Prime Atleta",
    description: "Performance do atleta: academia + futebol",
    start_url: "/",
    display: "standalone",
    background_color: "#0D1117",
    theme_color: "#0f1114",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  }
}
