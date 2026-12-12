/**
 * components/admin/AdminShell.tsx — the admin's frame: sidebar, mobile
 * drawer, and the page area.
 *
 * The sidebar lists every admin page. On phones it slides in from a menu
 * button and locks the page behind it (useLockBodyScroll, house rule).
 */
"use client";

import { Activity, Aperture, Briefcase, Clapperboard, Construction, DoorOpen, ExternalLink, FileCode2, FolderKanban, Gamepad2, Inbox, Landmark, Laptop, Layers, LayoutDashboard, LogOut, Megaphone, Menu, Quote, Rocket, Settings2, ShieldCheck, Shirt, Sparkles, Trash2, Type, Users, Wrench, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { cn } from "@/lib/utils";
import { signOutAction } from "@/app/admin/actions";
import { BackToTop } from "@/components/ui/BackToTop";
import { Toaster } from "./toast";

type NavItem = { href: string; label: string; icon: LucideIcon; badge?: number };

function navGroups(newMessages: number): Array<[string, NavItem[]]> {
  return [
    ["Overview", [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard }]],
    [
      "Content",
      [
        { href: "/admin/projects", label: "Projects", icon: FolderKanban },
        { href: "/admin/work-cards", label: "Work cards", icon: Clapperboard },
        { href: "/admin/ship-log", label: "Ship log", icon: Rocket },
        { href: "/admin/experience", label: "Experience", icon: Briefcase },
        { href: "/admin/services", label: "Services", icon: Layers },
        { href: "/admin/skills", label: "Skills", icon: Wrench },
        { href: "/admin/testimonials", label: "Testimonials", icon: Quote },
        { href: "/admin/gear", label: "Gear", icon: Laptop },
      ],
    ],
    [
      "Visitors",
      [
        { href: "/admin/messages", label: "Messages", icon: Inbox, badge: newMessages },
        { href: "/admin/scores", label: "Arcade scores", icon: Gamepad2 },
        { href: "/admin/assistant", label: "Ask Rye", icon: Sparkles },
        { href: "/admin/multiplayer", label: "Multiplayer", icon: Users },
      ],
    ],
    [
      "Site",
      [
        { href: "/admin/settings", label: "Settings", icon: Settings2 },
        { href: "/admin/logo", label: "Logo", icon: Aperture },
        { href: "/admin/hero", label: "Hero", icon: Type },
        { href: "/admin/marquee", label: "Marquee", icon: Megaphone },
        { href: "/admin/merch", label: "Merch", icon: Shirt },
        { href: "/admin/entrance", label: "Entrance", icon: DoorOpen },
        { href: "/admin/museum", label: "Museum Room", icon: Landmark },
        { href: "/admin/maintenance", label: "Maintenance", icon: Construction },
        // v1.10: two-factor, the personal PIN and the sign-in history.
        { href: "/admin/security", label: "Security", icon: ShieldCheck },
        { href: "/admin/system", label: "System", icon: Activity },
        { href: "/admin/trash", label: "Trash", icon: Trash2 },
        { href: "/admin/api-docs", label: "API docs", icon: FileCode2 },
      ],
    ],
  ];
}

function isActive(pathname: string, href: string) {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
}

function Sidebar({ pathname, newMessages, ownerEmail, onNavigate }: { pathname: string; newMessages: number; ownerEmail: string; onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1.5 px-4 py-5">
        <Link href="/admin" onClick={onNavigate} className="flex items-center gap-2.5">
          <Logo size={24} place="admin" />
          <span className="font-semibold tracking-tight">Horyezon</span>
          <span className="rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase text-subtle">admin</span>
        </Link>
        {/* Light / dark for the admin too: the same switch and saved choice as the site's header. */}
        <ThemeToggle />
      </div>
      <nav aria-label="Admin" className="flex-1 space-y-6 overflow-y-auto px-3 pb-6">
        {navGroups(newMessages).map(([group, items]) => (
          <div key={group}>
            <p className="px-2 pb-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-subtle">{group}</p>
            <ul className="space-y-0.5">
              {items.map(({ href, label, icon: Icon, badge }) => {
                const active = isActive(pathname, href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
                        active ? "bg-raised text-fg" : "text-muted hover:bg-raised/60 hover:text-fg"
                      )}
                    >
                      <Icon size={16} aria-hidden="true" />
                      {label}
                      {badge ? <span className="ml-auto rounded-full bg-accent px-1.5 font-mono text-[11px] font-semibold text-bg">{badge}</span> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="space-y-1 border-t p-3">
        <a href="/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-muted hover:bg-raised/60 hover:text-fg">
          <ExternalLink size={16} aria-hidden="true" /> View the site
        </a>
        <form action={signOutAction}>
          <button type="submit" className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-muted hover:bg-raised/60 hover:text-fg">
            <LogOut size={16} aria-hidden="true" /> Sign out
          </button>
        </form>
        <p className="truncate px-2.5 pt-1 font-mono text-[11px] text-subtle" title={ownerEmail}>
          {ownerEmail}
        </p>
      </div>
    </div>
  );
}

export function AdminShell({ newMessages, ownerEmail, children }: { newMessages: number; ownerEmail: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useLockBodyScroll(open);
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 border-r bg-bg lg:block">
        <Sidebar pathname={pathname} newMessages={newMessages} ownerEmail={ownerEmail} />
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-bg/90 px-4 backdrop-blur lg:hidden">
        <button type="button" onClick={() => setOpen(true)} aria-label="Open the admin menu" aria-expanded={open} className="inline-flex size-9 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-fg">
          <Menu size={18} />
        </button>
        <Logo size={22} place="admin" />
        <span className="font-semibold tracking-tight">Admin</span>
      </header>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <div role="dialog" aria-modal="true" aria-label="Admin menu" className="absolute inset-y-0 left-0 w-72 border-r bg-bg">
            <button type="button" onClick={() => setOpen(false)} aria-label="Close the admin menu" className="absolute right-3 top-4 inline-flex size-9 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-fg">
              <X size={18} />
            </button>
            <Sidebar pathname={pathname} newMessages={newMessages} ownerEmail={ownerEmail} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="lg:pl-60">
        <main id="admin-main" tabIndex={-1} className="mx-auto max-w-5xl px-5 py-8 outline-none sm:px-8 sm:py-10">
          {children}
        </main>
        {/* v1.9, kalamari.arts' button: centred on the content (past the sidebar), above a page's Save bar. */}
        <BackToTop focusId="admin-main" clearSaveBar className="lg:left-[calc(50%_+_7.5rem)]" />
      </div>
      <Toaster />
    </div>
  );
}
