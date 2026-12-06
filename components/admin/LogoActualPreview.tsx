/**
 * components/admin/LogoActualPreview.tsx — the Logo Studio's "Actual
 * preview": the logo where visitors will meet it, with the unsaved settings.
 *
 * Each view is a faithful, scaled-down copy of the real thing built from the
 * same classes and the real <Logo place="…">, so movement by place (still,
 * always, on hover) works here too: point at a logo to try "on hover". The
 * studio's scoped <style> (LogoStudio) gives every logo in here the unsaved
 * colours, speeds and thickness. The Museum Room view is the real 3D room,
 * loaded only when it's opened; the Maintenance page view (v1.4) is the real
 * maintenance page (components/site/MaintenancePage.tsx), with the saved
 * message.
 */
"use client";

import { Search, Sun } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { MaintenancePage } from "@/components/site/MaintenancePage";
import type { LogoStyle } from "@/lib/brand";
import { cn } from "@/lib/utils";

const LogoMuseumPreview = dynamic(() => import("./LogoMuseumPreview"), {
  ssr: false,
  loading: () => <p className="grid h-full place-items-center font-mono text-xs text-white/60">Opening the room…</p>,
});

export type PreviewSite = { shortName: string; knownAs: string; company: string; name: string; title: string; maintenanceMessage: string };

const VIEWS = {
  header: "Site header",
  hero: "Home page",
  footer: "Footer",
  admin: "Admin sidebar",
  tab: "Browser tab",
  phone: "Phone",
  card: "Share card",
  museum: "Museum Room",
  maintenance: "Maintenance page",
} as const;
type View = keyof typeof VIEWS;

/** Views that follow the site's theme (the others have their own look). */
const THEMED: View[] = ["header", "hero", "footer", "admin", "maintenance"];

const shapeClass = { rounded: "rounded-[22%]", square: "rounded-none", circle: "rounded-full" } as const;

/** The icon as the browser and the phone show it: the tile on the icon background, in its shape. */
function Icon({ logo, size }: { logo: LogoStyle; size: number }) {
  return (
    <span className={cn("inline-flex shrink-0 overflow-hidden", shapeClass[logo.iconShape])} style={{ width: size, height: size, background: logo.iconBackground }}>
      <Logo size={size} variant="tile" className="dark" />
    </span>
  );
}

const noNavigation = (event: React.MouseEvent) => event.preventDefault();

function SiteHeader({ site }: { site: PreviewSite }) {
  return (
    <div className="border-b bg-bg/80">
      <div className="flex h-16 items-center gap-4 px-6">
        <a href="#" onClick={noNavigation} className="flex shrink-0 items-center gap-2.5">
          <Logo size={26} place="header" />
          <span className="font-semibold tracking-tight">{site.shortName}</span>
          <span className="hidden text-sm text-subtle lg:inline">/ {site.knownAs}</span>
        </a>
        <span className="ml-4 hidden gap-5 text-sm text-muted md:flex">
          <span>Work</span>
          <span>Museum</span>
          <span>Arcade</span>
          <span>Ship log</span>
          <span>About</span>
        </span>
        <span className="ml-auto flex items-center gap-1.5">
          <span className="hidden h-8 items-center gap-2 rounded-lg border px-2.5 text-sm text-muted sm:inline-flex">
            <Search size={14} aria-hidden="true" /> Search
          </span>
          <Sun size={16} className="mx-2 text-muted" aria-hidden="true" />
          <span className="inline-flex h-8 items-center rounded-lg bg-fg px-3 text-sm font-medium text-bg">Contact</span>
        </span>
      </div>
      <div className="h-24" />
    </div>
  );
}

function Hero({ site }: { site: PreviewSite }) {
  return (
    <div className="px-8 py-12">
      <div className="flex items-center gap-3">
        <Logo size={40} place="hero" />
        <p className="kicker">{site.company}</p>
      </div>
      <p className="mt-6 text-4xl font-semibold tracking-display">{site.name}</p>
      <p className="mt-3 text-lg font-medium text-fg/90">{site.title}</p>
    </div>
  );
}

function Footer({ site }: { site: PreviewSite }) {
  return (
    <div className="border-t">
      <div className="px-8 py-10">
        <a href="#" onClick={noNavigation} className="inline-flex items-center gap-2.5">
          <Logo size={28} place="footer" />
          <span className="font-semibold tracking-tight">{site.company}</span>
        </a>
        <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">Products by {site.shortName}, and the portfolio of {site.name}.</p>
      </div>
      <div className="flex justify-between border-t px-8 py-4 font-mono text-xs text-subtle">
        <span>© {new Date().getFullYear()} {site.company}</span>
        <span>build a1b2c3d</span>
      </div>
    </div>
  );
}

function AdminSidebar() {
  return (
    <div className="w-60 border-r bg-bg">
      <div className="flex items-center gap-1.5 px-4 py-5">
        <a href="#" onClick={noNavigation} className="flex items-center gap-2.5">
          <Logo size={24} place="admin" />
          <span className="font-semibold tracking-tight">Horyezon</span>
          <span className="rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase text-subtle">admin</span>
        </a>
      </div>
      <div className="space-y-1 px-3 pb-6 text-sm">
        <p className="rounded-lg bg-raised px-2.5 py-2 text-fg">Dashboard</p>
        <p className="px-2.5 py-2 text-muted">Projects</p>
        <p className="px-2.5 py-2 text-muted">Logo</p>
      </div>
    </div>
  );
}

function BrowserTab({ logo, site }: { logo: LogoStyle; site: PreviewSite }) {
  return (
    <div className="dark overflow-hidden rounded-xl border bg-[#202124] text-[#e8eaed]">
      <div className="flex items-end gap-1 px-3 pt-3">
        <div className="flex h-9 w-64 items-center gap-2 rounded-t-lg bg-[#35363a] px-3 text-xs">
          <Icon logo={logo} size={16} />
          <span className="truncate">
            {site.name} · {site.shortName}
          </span>
        </div>
        <div className="flex h-8 w-44 items-center gap-2 px-3 text-xs text-[#9aa0a6]">
          <span className="size-4 rounded bg-[#5f6368]" />
          <span className="truncate">Another tab</span>
        </div>
      </div>
      <div className="flex items-center gap-3 bg-[#35363a] px-4 py-2.5 text-xs text-[#9aa0a6]">
        <span className="flex-1 rounded-full bg-[#202124] px-4 py-1.5">horyezon.dev</span>
      </div>
      <div className="flex items-center gap-4 px-5 py-6 text-xs text-[#9aa0a6]">
        <span>At the sizes browsers use:</span>
        <Icon logo={logo} size={16} />
        <Icon logo={logo} size={32} />
        <Icon logo={logo} size={48} />
      </div>
    </div>
  );
}

function Phone({ logo }: { logo: LogoStyle }) {
  const others = ["#3B82F6", "#22C55E", "#F59E0B", "#EF4444", "#A855F7", "#14B8A6", "#64748B"];
  return (
    <div className="mx-auto w-72 rounded-[2.5rem] border-4 border-[#1f1f23] bg-gradient-to-b from-[#1b2a4a] via-[#2b1e3f] to-[#0e1424] p-6 shadow-2xl">
      <div className="grid grid-cols-4 gap-x-4 gap-y-5 pt-6">
        {others.slice(0, 5).map((color) => (
          <span key={color} className="flex flex-col items-center gap-1.5">
            <span className="size-14 rounded-[22%]" style={{ background: color, opacity: 0.55 }} />
            <span className="h-2 w-10 rounded bg-white/25" />
          </span>
        ))}
        <span className="flex flex-col items-center gap-1.5">
          <Icon logo={logo} size={56} />
          <span className="text-[11px] text-white">Horyezon</span>
        </span>
        {others.slice(5).map((color) => (
          <span key={color} className="flex flex-col items-center gap-1.5">
            <span className="size-14 rounded-[22%]" style={{ background: color, opacity: 0.55 }} />
            <span className="h-2 w-10 rounded bg-white/25" />
          </span>
        ))}
      </div>
      <div className="mt-10 rounded-3xl bg-white/10 p-3">
        <div className="flex justify-around">
          {others.slice(0, 3).map((color) => (
            <span key={color} className="size-12 rounded-[22%]" style={{ background: color, opacity: 0.55 }} />
          ))}
          <Icon logo={logo} size={48} />
        </div>
      </div>
    </div>
  );
}

function ShareCard({ logo, site }: { logo: LogoStyle; site: PreviewSite }) {
  return (
    // The share card's proportions (1200 × 630), as a chat app shows it.
    <div className="dark relative aspect-[1200/630] w-full overflow-hidden rounded-xl border" style={{ background: `radial-gradient(circle at 85% 20%, ${logo.inner.color}33, transparent 55%), #040205` }}>
      <div className="absolute -right-[6%] top-1/2 -translate-y-1/2">
        <Logo size={300} />
      </div>
      <div className="relative flex h-full flex-col p-[6%] text-[#f4f4f6]">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-white/60">{site.company}</p>
        <p className="mt-3 text-3xl font-bold">{site.name}</p>
        <p className="mt-2 text-base text-white/80">{site.title}</p>
        <p className="mt-auto flex items-center gap-2 text-xs text-white/70">
          <span className="size-2 rounded-full" style={{ background: logo.inner.color }} />
          horyezon.dev · Work · Museum Room · Arcade · Ship log
        </p>
      </div>
    </div>
  );
}

export function LogoActualPreview({ logo, site }: { logo: LogoStyle; site: PreviewSite }) {
  const [view, setView] = useState<View>("header");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const themed = THEMED.includes(view);

  return (
    <section aria-labelledby="actual-preview" className="rounded-2xl border bg-panel/40 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="actual-preview" className="kicker">
          Actual preview
        </h2>
        {themed ? (
          <div role="radiogroup" aria-label="Preview theme" className="inline-flex rounded-lg border p-0.5 text-xs">
            {(["dark", "light"] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={theme === value}
                onClick={() => setTheme(value)}
                className={cn("rounded-md px-2.5 py-1 capitalize", theme === value ? "bg-raised text-fg" : "text-muted hover:text-fg")}
              >
                {value}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <p className="mt-1 text-xs text-subtle">Where visitors will see it, with what&apos;s on screen now. Point at a logo to try &quot;on hover&quot;.</p>

      <div role="tablist" aria-label="Preview" className="mt-4 flex flex-wrap gap-1">
        {(Object.keys(VIEWS) as View[]).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`preview-tab-${key}`}
            aria-selected={view === key}
            aria-controls="preview-panel"
            onClick={() => setView(key)}
            className={cn("rounded-full border px-3 py-1 text-xs transition-colors", view === key ? "border-line-strong bg-raised text-fg" : "text-muted hover:text-fg")}
          >
            {VIEWS[key]}
          </button>
        ))}
      </div>

      <div id="preview-panel" role="tabpanel" aria-labelledby={`preview-tab-${view}`} className="mt-4">
        {themed ? (
          // A theme island: the site's tokens (and the logo's light/dark colours) for the chosen theme.
          <div className={cn(theme, "overflow-hidden rounded-xl border bg-bg text-fg")}>
            {view === "header" ? <SiteHeader site={site} /> : null}
            {view === "hero" ? <Hero site={site} /> : null}
            {view === "footer" ? <Footer site={site} /> : null}
            {view === "admin" ? <AdminSidebar /> : null}
            {view === "maintenance" ? (
              <MaintenancePage
                message={site.maintenanceMessage}
                company={site.company}
                shortName={site.shortName}
                personName={site.name}
                glow={logo.places.maintenance.glow ?? logo.glow}
                fullScreen={false}
                preview
              />
            ) : null}
          </div>
        ) : null}
        {view === "tab" ? <BrowserTab logo={logo} site={site} /> : null}
        {view === "phone" ? <Phone logo={logo} /> : null}
        {view === "card" ? <ShareCard logo={logo} site={site} /> : null}
        {view === "museum" ? (
          <div className="aspect-video overflow-hidden rounded-xl border bg-[#040205]">
            <LogoMuseumPreview logo={logo} />
          </div>
        ) : null}
      </div>
    </section>
  );
}
