/**
 * app/layout.tsx — the root layout: <html>, fonts, the theme bootstrap and
 * the site-wide metadata.
 *
 * Every route (public site and admin) renders inside this, so keep it lean:
 * anything added here is paid for on every page.
 *
 * Theme: dark is the brand default, so <html> is rendered with `class="dark"`.
 * The inline script runs before first paint and removes it only for a visitor
 * who chose light earlier (saved in localStorage by the theme toggle). That
 * order means nobody ever sees the wrong theme flash.
 *
 * Logo: Admin → Logo's colours, speeds and thickness go into <head> as CSS
 * custom properties, with a rule per place for how its logos move (one small
 * <style>). Every <Logo> reads them, so no component needs the settings.
 */
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { logoStyleTag } from "@/lib/brand";
import { getSiteSettings } from "@/lib/content";
import { entranceBootstrap } from "@/lib/entrance";
import { env } from "@/lib/env";
import { entranceAllowed } from "@/lib/maintenance";
import "./globals.css";

// next/font self-hosts both faces: no request to Google at runtime. Both are
// in the first screen (headings, and the monospace labels and terminal), so
// both are preloaded. Tried without the mono preload (11/30/26): no score
// gain on Lighthouse's simulated phone, and a small layout shift on swap.
const geistSans = Geist({ subsets: ["latin"], variable: "--font-geist-sans", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const { seo, person, brand } = await getSiteSettings();
  return {
    metadataBase: new URL(env.siteUrl),
    title: { default: seo.title, template: `%s · ${brand.shortName}` },
    description: seo.description,
    keywords: seo.keywords,
    authors: [{ name: person.name, url: env.siteUrl }],
    creator: person.name,
    applicationName: brand.company,
    openGraph: {
      type: "website",
      siteName: brand.company,
      title: seo.title,
      description: seo.description,
      locale: "en_US",
      url: "/",
    },
    twitter: { card: "summary_large_image", title: seo.title, description: seo.description },
    alternates: { canonical: "/" },
  };
}

export const viewport: Viewport = {
  colorScheme: "dark light",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#040205" },
    { media: "(prefers-color-scheme: light)", color: "#FAFAFB" },
  ],
};

// Before first paint: the saved theme, and the browser's one-time install
// offer kept for the footer's "Install the app" (lib/pwa-install.ts), since it
// can fire before React is listening.
const themeBootstrap = `try{if(localStorage.getItem("theme")==="light")document.documentElement.classList.remove("dark")}catch(e){}window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__installPrompt=e});`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { logo, entrance, maintenance } = await getSiteSettings();
  // Admin → Maintenance: no Entrance while the site (or the home page) is offline.
  const entranceScript = entranceAllowed(maintenance) ? entranceBootstrap(entrance) : "";
  return (
    <html
      lang="en"
      className={`dark ${geistSans.variable} ${geistMono.variable}`}
      // The theme script may change the class before React hydrates.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
        <style dangerouslySetInnerHTML={{ __html: logoStyleTag(logo) }} />
        {/* Admin → Entrance: decides before the first paint whether the Entrance shows (lib/entrance.ts). */}
        {entranceScript ? <script dangerouslySetInnerHTML={{ __html: entranceScript }} /> : null}
      </head>
      <body>{children}</body>
    </html>
  );
}
