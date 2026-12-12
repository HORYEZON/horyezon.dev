/**
 * components/admin/SettingsLinks.tsx — the cards at the top of Admin →
 * Settings that lead to the site's other settings pages (v1.4.1).
 *
 * The owner, 12/06/26, asked whether this site has "Admin/Settings/API Docs
 * katulad sa 3 projects": kalamari.arts' and scriptovernovel.music's
 * Settings pages are hubs of cards (Maintenance Mode, Backup & Restore, API
 * Docs…). This site's Settings page is a form, so the cards sit above it,
 * laid out like theirs: an icon, a title, a line about the page, and a footer
 * line, which for Maintenance is whether the site is up right now and for API
 * Docs how many endpoints the docs cover (counted from the same document the
 * Swagger page shows, so it can't go stale).
 *
 * A server component: no JavaScript ships for it.
 */
import { Activity, BookOpen, ChevronRight, Construction, ShieldCheck, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { listPageLabels, type MaintenanceSettings } from "@/lib/maintenance";
import { cn } from "@/lib/utils";

type Card = { href: string; icon: LucideIcon; title: string; text: string; footer: string; alert?: boolean };

export function SettingsLinks({ maintenance, operations, twoFactorOn = false }: { maintenance: MaintenanceSettings; operations: number; twoFactorOn?: boolean }) {
  const offline = maintenance.enabled
    ? "The whole site is offline"
    : maintenance.pages.length
      ? `${listPageLabels(maintenance.pages)} ${maintenance.pages.length === 1 ? "is" : "are"} offline`
      : null;
  const cards: Card[] = [
    {
      href: "/admin/maintenance",
      icon: Construction,
      title: "Maintenance",
      text: "Take the whole site, or some pages, offline behind a page with the ring turning and glowing",
      footer: offline ?? "The site is live",
      alert: Boolean(offline),
    },
    {
      href: "/admin/api-docs",
      icon: BookOpen,
      title: "API Docs",
      text: `Interactive OpenAPI reference for all ${operations} API endpoints`,
      footer: "OpenAPI 3.0 · Swagger UI · Try it out",
    },
    {
      // v1.10 (kalamari.arts' Docs/Admin_LoginSecurity_120626.md)
      href: "/admin/security",
      icon: ShieldCheck,
      title: "Security",
      text: "Two-factor authentication, your personal PIN, and every sign-in with where it came from and on what device",
      footer: twoFactorOn ? "Two-factor is on" : "Two-factor is off",
      alert: !twoFactorOn,
    },
    {
      href: "/admin/system",
      icon: Activity,
      title: "System",
      text: "Live checks of the database, storage, AI, email and cron, which variables are set, and the running build",
      footer: "Health · Variables · Build",
    },
  ];

  return (
    <nav aria-label="More settings" className="mb-8 grid gap-4 md:grid-cols-3">
      {cards.map(({ href, icon: Icon, title, text, footer, alert }) => (
        <Link key={href} href={href} className="group flex flex-col gap-4 rounded-2xl border bg-panel/40 p-5 transition-colors hover:border-line-strong hover:bg-panel">
          <span className="flex items-center justify-between">
            <span className="flex size-11 items-center justify-center rounded-xl bg-accent/10 text-accent-text">
              <Icon size={20} aria-hidden="true" />
            </span>
            <ChevronRight size={18} aria-hidden="true" className="text-subtle transition-transform group-hover:translate-x-1 group-hover:text-fg" />
          </span>
          <span>
            <span className="block text-base font-semibold">{title}</span>
            <span className="mt-1 block text-xs leading-relaxed text-muted">{text}</span>
          </span>
          <span className={cn("mt-auto flex items-center gap-2 border-t pt-3 font-mono text-[11px]", alert ? "text-warn" : "text-subtle")}>
            {alert ? <span aria-hidden="true" className="size-1.5 rounded-full bg-warn motion-safe:animate-pulse" /> : null}
            {footer}
          </span>
        </Link>
      ))}
    </nav>
  );
}
