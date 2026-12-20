import type { MetadataRoute } from "next";

// Macht die Seite installierbar: vom Startbildschirm aus öffnet sie sich ohne Browserleiste.
// Android/Chrome nutzt das nur über HTTPS (siehe docs/website.md, „Als App installieren“).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kleiderschrank",
    short_name: "Kleiderschrank",
    description: "Kleidung erfassen, Outfits speichern, Wunschliste und Statistiken",
    lang: "de",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f6f4f0",
    theme_color: "#2f4a3a",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
