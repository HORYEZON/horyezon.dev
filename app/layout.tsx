/**
 * app/layout.tsx — the root layout: <html>, fonts and the theme bootstrap.
 *
 * Every route (public site and admin) renders inside this, so keep it lean:
 * anything added here is paid for on every page.
 *
 * Theme: dark is the brand default, so <html> is rendered with `class="dark"`.
 * The inline script runs before first paint and removes it only for a visitor
 * who chose light earlier (saved in localStorage by the theme toggle). That
 * order means nobody ever sees the wrong theme flash.
 */
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { env } from "@/lib/env";
import "./globals.css";

// Both faces are in the first screen (headings and the monospace labels), so
// both are preloaded. next/font self-hosts them: no request to Google at runtime.
const geistSans = Geist({ subsets: ["latin"], variable: "--font-geist-sans", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: {
    default: "Horyezon Indie Solutions Inc. — John Ryan Briz",
    template: "%s · Horyezon",
  },
  description:
    "John Ryan Briz, senior full-stack AI engineer, and the products of Horyezon Indie Solutions Inc.",
};

export const viewport: Viewport = {
  colorScheme: "dark light",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#040205" },
    { media: "(prefers-color-scheme: light)", color: "#FAFAFB" },
  ],
};

const themeBootstrap = `try{if(localStorage.getItem("theme")==="light")document.documentElement.classList.remove("dark")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`dark ${geistSans.variable} ${geistMono.variable}`}
      // The theme script may change the class before React hydrates.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
