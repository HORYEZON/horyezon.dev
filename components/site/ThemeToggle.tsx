/**
 * components/site/ThemeToggle.tsx — the light/dark switch.
 *
 * The theme is the `dark` class on <html>. app/layout.tsx applies the saved
 * choice before first paint; this button flips it and saves the new one.
 * The server can't know the saved choice, so the icon is decided after mount
 * (the label stays the same on both sides to avoid a hydration mismatch).
 */
"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Applies and remembers a theme. Also used by the command palette. */
export function applyTheme(dark: boolean) {
  document.documentElement.classList.toggle("dark", dark);
  try {
    localStorage.setItem("theme", dark ? "dark" : "light");
  } catch {
    // Private mode can refuse storage; the switch still works for this visit.
  }
  window.dispatchEvent(new CustomEvent("themechange", { detail: { dark } }));
}

export function ThemeToggle({ className }: { className?: string }) {
  const [dark, setDark] = useState(true);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    const sync = (event: Event) => setDark((event as CustomEvent<{ dark: boolean }>).detail.dark);
    window.addEventListener("themechange", sync);
    return () => window.removeEventListener("themechange", sync);
  }, []);

  return (
    <button
      type="button"
      onClick={() => applyTheme(!document.documentElement.classList.contains("dark"))}
      aria-label="Toggle light and dark theme"
      className={cn(
        "inline-flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-raised hover:text-fg",
        className
      )}
    >
      {dark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
    </button>
  );
}
