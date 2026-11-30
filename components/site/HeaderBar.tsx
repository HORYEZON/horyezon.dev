/**
 * components/site/HeaderBar.tsx — the sticky header (client side).
 *
 * Holds what needs the browser: the active link (from the URL), the mobile
 * menu, the ⌘K label (⌘ on Apple, Ctrl elsewhere) and the palette's open
 * state. Everything it shows is passed in by components/site/SiteHeader.tsx.
 */
"use client";

import { Menu, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { Kbd } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";
import { isActivePath, type NavItem } from "@/lib/site-nav";
import { cn } from "@/lib/utils";
import { CommandPalette, type PaletteItem } from "./CommandPalette";
import { ThemeToggle } from "./ThemeToggle";

type HeaderBarProps = {
  shortName: string;
  knownAs: string;
  nav: NavItem[];
  paletteItems: PaletteItem[];
  email: string | null;
};

export function HeaderBar({ shortName, knownAs, nav, paletteItems, email }: HeaderBarProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [modifier, setModifier] = useState("⌘");

  useLockBodyScroll(menuOpen);

  // Close the mobile menu whenever the page changes.
  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    if (!/Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent)) setModifier("Ctrl");
  }, []);

  return (
    <>
      <header className="sticky top-0 z-40 border-b bg-bg/80 backdrop-blur-md">
        <div className="container-page flex h-16 items-center gap-4">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <Logo size={26} place="header" />
            <span className="font-semibold tracking-tight">{shortName}</span>
            <span className="hidden text-sm text-subtle lg:inline">/ {knownAs}</span>
          </Link>

          <nav aria-label="Main" className="ml-4 hidden items-center gap-0.5 md:flex">
            {nav.map((item) => {
              const active = isActivePath(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-sm transition-colors",
                    active ? "text-fg" : "text-muted hover:text-fg"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden h-8 items-center gap-2 rounded-lg border px-2.5 text-sm text-muted transition-colors hover:text-fg sm:inline-flex"
            >
              <Search size={14} aria-hidden="true" />
              <span>Search</span>
              <Kbd>{modifier} K</Kbd>
            </button>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Search pages, projects and actions"
              className="inline-flex size-8 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-fg sm:hidden"
            >
              <Search size={16} aria-hidden="true" />
            </button>
            <ThemeToggle />
            <ButtonLink href="/contact" size="sm" className="hidden sm:inline-flex">
              Contact
            </ButtonLink>
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              className="inline-flex size-8 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-fg md:hidden"
            >
              {menuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      {menuOpen ? (
        <div
          id="mobile-menu"
          className="fixed inset-x-0 bottom-0 top-16 z-30 overflow-y-auto border-t bg-bg md:hidden"
        >
          <nav aria-label="Mobile" className="container-page flex flex-col py-6">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                // Close at once; waiting for the new page to commit leaves the menu over it briefly.
                onClick={() => setMenuOpen(false)}
                aria-current={isActivePath(pathname, item.href) ? "page" : undefined}
                className="border-b py-4 text-2xl font-semibold tracking-tight"
              >
                {item.label}
                {item.description ? (
                  <span className="mt-1 block text-sm font-normal tracking-normal text-subtle">{item.description}</span>
                ) : null}
              </Link>
            ))}
            <ButtonLink href="/contact" className="mt-8" onClick={() => setMenuOpen(false)}>
              Start a conversation
            </ButtonLink>
          </nav>
        </div>
      ) : null}

      <CommandPalette items={paletteItems} email={email} open={paletteOpen} onOpenChange={setPaletteOpen} />
    </>
  );
}
