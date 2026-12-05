/**
 * app/manifest.ts — the web app manifest (/manifest.webmanifest).
 *
 * Lets the site install as an app ("Install the app" in the footer,
 * components/pwa/InstallAppButton.tsx), with the ring as the icon. The icons
 * are drawn from Admin → Logo at request time (app/icons/[file]/route.ts). A
 * phone keeps the icon it installed until the app is added again. Pages open
 * offline once seen (public/sw.js).
 */
import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Horyezon Indie Solutions Inc. — John Ryan Briz",
    short_name: "Horyezon",
    description: "John Ryan Briz, software full-stack AI engineer, and the products of Horyezon Indie Solutions Inc.",
    // The app's identity: installs from any page are the same app.
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    lang: "en",
    background_color: BRAND.black,
    theme_color: BRAND.black,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
