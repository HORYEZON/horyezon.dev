/**
 * app/manifest.ts — the web app manifest (/manifest.webmanifest).
 *
 * Lets phones "Add to Home Screen" with the ring as the icon. Icons are made
 * by `yarn icons` from lib/brand.ts.
 */
import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Horyezon Indie Solutions Inc. — John Ryan Briz",
    short_name: "Horyezon",
    description: "John Ryan Briz, senior full-stack AI engineer, and the products of Horyezon Indie Solutions Inc.",
    start_url: "/",
    display: "standalone",
    background_color: BRAND.black,
    theme_color: BRAND.black,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
