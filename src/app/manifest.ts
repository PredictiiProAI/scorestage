import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "ScoreStage — jurizare live",
    short_name: "ScoreStage",
    description: "Jurizare live și management al competițiilor pentru orice sport, dans sau talent.",
    lang: "ro",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#020617",
    theme_color: "#020617",
    categories: ["sports", "productivity", "utilities"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Juriu", url: "/judge", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Masa tehnică", url: "/desk", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
