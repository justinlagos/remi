import type { MetadataRoute } from "next";
import { COLOURS } from "@/components/brand/data";
import { t } from "@/messages/en";

/**
 * The web app manifest, served at /manifest.webmanifest and linked from every page. Installed,
 * Remi opens on Remi (the agent) in its own window. The icons are drawn from the brand symbol by
 * scripts/pwa-icons.mjs; the colours are the brand's, from COLOURS (checked against tokens.css).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/remi",
    name: t("app.name"),
    short_name: t("app.name"),
    description: t("profile.app.description"),
    start_url: "/remi",
    scope: "/",
    display: "standalone",
    theme_color: COLOURS.violet.hex,
    background_color: COLOURS.softLilac.hex,
    lang: "en-GB",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
