/**
 * components/ui/BackToTop.tsx — the floating "back to top" button (v1.9), on
 * the public site and in the admin.
 *
 * Ported from kalamari.arts (components/public/BackToTop.tsx and
 * components/admin/AdminBackToTop.tsx, the same button in both): a round
 * dark pill with a chevron, bottom centre, that fades up once the page has
 * scrolled 300 px and glides back to the top. The owner, 12/06/26: "lagay ka
 * ng back to top icon … gayahin mo codebase at UI layout". kalamari keeps two
 * identical files; here it's one, with what this site needs on top:
 *
 *   - z-[25], under this site's overlays (the search, Ask Rye's panel: z-50;
 *     the phone menu: z-30; the Museum Room in landscape: z-70), so it never
 *     sits on an open panel;
 *   - `clearSaveBar` (the admin): many admin pages pin a Save bar to the
 *     bottom (each marked data-save-bar); while one is there the button rides
 *     above it instead of on it;
 *   - while hidden it can't be reached with the keyboard either, and after a
 *     jump the page's <main> takes the focus (`focusId`), so the keyboard goes
 *     on from the top rather than from a button that just vanished;
 *   - with reduced motion it jumps instead of gliding.
 */
"use client";

import { ChevronUp } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** How far down the page before it shows (kalamari's). */
const SHOW_AFTER = 300;

export function BackToTop({ focusId, clearSaveBar = false, className }: { focusId: string; clearSaveBar?: boolean; className?: string }) {
  const pathname = usePathname();
  const [show, setShow] = useState(false);
  const [lifted, setLifted] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShow(window.scrollY > SHOW_AFTER);
      if (clearSaveBar) setLifted(document.querySelector("[data-save-bar]") !== null);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
    // pathname: a client-side page change can add or remove a Save bar.
  }, [clearSaveBar, pathname]);

  function toTop() {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(focusId)?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
  }

  return (
    <button
      type="button"
      onClick={toTop}
      aria-label="Back to top"
      aria-hidden={!show}
      tabIndex={show ? 0 : -1}
      className={cn(
        "fixed left-1/2 z-[25] -translate-x-1/2",
        lifted ? "bottom-[5.25rem]" : "bottom-6",
        "bg-[#040205]/80 text-white hover:bg-[#1b1a21]",
        "rounded-full border border-white/10 p-3",
        "shadow-xl backdrop-blur-md",
        "flex cursor-pointer items-center justify-center",
        "transition-all duration-300 hover:scale-110 active:scale-95",
        show ? "pointer-events-auto translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0",
        className
      )}
    >
      <ChevronUp className="size-5" aria-hidden="true" />
    </button>
  );
}
