import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Prime Atleta",
    short_name: "Prime Atleta",
    description: "Performance para quem pratica mais de um esporte",
    start_url: "/",
    display: "standalone",
    background_color: "#0B0F10",
    theme_color: "#0B0F10",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
