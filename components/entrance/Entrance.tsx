/**
 * components/entrance/Entrance.tsx — what a visitor meets before the home page
 * (Admin → Entrance): the Splash, or the 3D foyer with one door.
 *
 * The markup is rendered on the server with every public page while the
 * Entrance is on, and stays hidden by CSS unless the <head> script
 * (lib/entrance.ts) put `entrance-open` on <html> before the first paint. So
 * it shows from the very first frame, and pages it doesn't apply to never
 * see it.
 *
 * While it's open the page behind it can't be reached by keyboard (`inert`)
 * and doesn't scroll. Enter (the button, the foyer's door, or the splash
 * timing out) plays the chosen transition (./transition.ts) into the page;
 * Skip and Esc go straight in. The foyer's 3D scene is downloaded only when
 * it's actually shown, and falls back to the splash without WebGL.
 */
"use client";

import { ArrowRight } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import type { LogoStyle } from "@/lib/brand";
import type { EntranceSettings } from "@/lib/content/site";
import { rememberEntrance } from "@/lib/entrance";
import { playTransition } from "./transition";

const Foyer = dynamic(() => import("./Foyer"), { ssr: false });

const SHEET = "#040205";

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Makes everything else on the page unreachable (or reachable again). */
function setPageInert(overlay: HTMLElement, inert: boolean) {
  for (const element of Array.from(document.body.children)) {
    if (element.contains(overlay)) continue;
    if (inert) element.setAttribute("inert", "");
    else element.removeAttribute("inert");
  }
}

export function Entrance({ settings, logo }: { settings: EntranceSettings; logo: LogoStyle }) {
  const sheet = useRef<HTMLDivElement>(null);
  const enterButton = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [foyer, setFoyer] = useState(false);

  const close = useCallback(() => {
    document.documentElement.classList.remove("entrance-open");
    if (sheet.current) setPageInert(sheet.current, false);
    setOpen(false);
    // Start the page from its top, with focus at the start of the document.
    window.scrollTo(0, 0);
    document.body.focus?.();
  }, []);

  const enter = useCallback(
    async (color: string = SHEET, animate = true) => {
      if (!sheet.current || leaving) return;
      setLeaving(true);
      rememberEntrance(settings.frequency);
      if (animate) await playTransition(sheet.current, settings.effect, color);
      close();
    },
    [close, leaving, settings.effect, settings.frequency]
  );

  // Open only if the <head> script said so, before React even started.
  useEffect(() => {
    if (!document.documentElement.classList.contains("entrance-open") || !sheet.current) return;
    setOpen(true);
    setPageInert(sheet.current, true);
    if (settings.mode === "foyer" && hasWebGL()) setFoyer(true);
    else requestAnimationFrame(() => enterButton.current?.focus());
  }, [settings.mode]);

  // Esc skips the splash (in the foyer it lets go of the mouse; the foyer has its own Skip); the splash may move on by itself.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !foyer) void enter(SHEET, false);
    };
    window.addEventListener("keydown", onKey);
    const timer = !foyer && settings.autoSeconds > 0 ? setTimeout(() => void enter(), settings.autoSeconds * 1000) : null;
    return () => {
      window.removeEventListener("keydown", onKey);
      if (timer) clearTimeout(timer);
    };
  }, [enter, foyer, open, settings.autoSeconds]);

  return (
    <div
      ref={sheet}
      role="dialog"
      aria-modal="true"
      aria-label={settings.title}
      data-entrance={settings.mode}
      className="entrance fixed inset-0 z-[70] flex-col items-center justify-center overflow-hidden text-white"
      style={{ background: SHEET }}
    >
      {foyer ? (
        <Foyer logo={logo} doorLabel={settings.doorLabel} onEnter={(color) => void enter(color)} onSkip={() => void enter(SHEET, false)} />
      ) : (
        <>
          <div className="dark flex flex-col items-center px-6 text-center">
            <Logo size={168} place="hero" />
            <p className="mt-8 font-mono text-[11px] uppercase tracking-[0.3em] text-white/60">{settings.title}</p>
            {settings.subtitle ? <p className="mt-3 max-w-md text-lg text-white/85">{settings.subtitle}</p> : null}
            <button
              ref={enterButton}
              type="button"
              onClick={() => void enter()}
              className="mt-10 inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-black transition-transform hover:scale-[1.03]"
            >
              {settings.button} <ArrowRight size={16} aria-hidden="true" />
            </button>
            {settings.mode === "foyer" ? <p className="mt-4 font-mono text-xs text-white/50">Opening the foyer…</p> : null}
          </div>
          {settings.autoSeconds > 0 ? (
            // How long until it moves on by itself.
            <span aria-hidden="true" className="entrance-timer absolute bottom-0 left-0 h-0.5 bg-white/50" style={{ animationDuration: `${settings.autoSeconds}s` }} />
          ) : null}
        </>
      )}
      {!foyer ? (
        <button type="button" onClick={() => void enter(SHEET, false)} className="absolute right-4 top-4 z-10 rounded-full border border-white/20 bg-black/40 px-3 py-1.5 text-xs text-white/80 hover:text-white">
          Skip
        </button>
      ) : null}
    </div>
  );
}
