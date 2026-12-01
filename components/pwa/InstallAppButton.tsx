/**
 * components/pwa/InstallAppButton.tsx — "Install the app" in the footer: the
 * site as an app on the visitor's phone or computer (app/manifest.ts,
 * public/sw.js). Ported from kalamari.arts.
 *
 *   - Chrome, Edge, Samsung Internet: opens the browser's own install dialog.
 *   - iPhone / iPad: there's no dialog to open, so it shows the three taps
 *     (Share → Add to Home Screen → Add) in a small sheet.
 *   - Anywhere it can't help (Firefox on a computer, the installed app
 *     itself): nothing.
 */
"use client";

import { Download, Share, SquarePlus, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";
import { getInstallState, getServerInstallState, promptInstall, subscribeInstall } from "@/lib/pwa-install";
import { cn } from "@/lib/utils";

export function InstallAppButton({ appName, className }: { appName: string; className?: string }) {
  const state = useSyncExternalStore(subscribeInstall, getInstallState, getServerInstallState);
  const [showSteps, setShowSteps] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  if (!state.ready || state.installed || (!state.canPrompt && !state.ios)) {
    return note ? (
      <p role="status" className={cn("font-mono text-xs text-subtle", className)}>
        {note}
      </p>
    ) : null;
  }

  async function install() {
    if (!state.canPrompt) {
      setShowSteps(true);
      return;
    }
    const outcome = await promptInstall();
    if (outcome === "accepted") setNote(`${appName} is installed.`);
  }

  return (
    <div className={className}>
      <button
        ref={buttonRef}
        type="button"
        onClick={install}
        className="inline-flex h-8 items-center gap-2 rounded-full border px-3.5 font-mono text-xs text-muted transition-colors hover:border-line-strong hover:text-fg"
      >
        <Download size={13} aria-hidden="true" />
        Install the app
      </button>
      {showSteps ? (
        <IosSteps
          appName={appName}
          onClose={() => {
            setShowSteps(false);
            buttonRef.current?.focus();
          }}
        />
      ) : null}
    </div>
  );
}

/** iPhone and iPad: the three taps, in a sheet that keeps the keyboard inside it until it closes. */
function IosSteps({ appName, onClose }: { appName: string; onClose: () => void }) {
  useLockBodyScroll(true);
  const panelRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!mounted) return;
    panelRef.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      // Keep Tab inside the sheet.
      const focusable = panelRef.current.querySelectorAll<HTMLElement>("button, a[href]");
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mounted, onClose]);

  if (!mounted) return null;
  const step = "flex items-start gap-3 rounded-xl border px-4 py-3";
  return createPortal(
    <div
      className="fixed inset-0 z-[130] flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="install-steps-title" className="w-full max-w-sm rounded-2xl border bg-panel p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <p id="install-steps-title" className="text-lg font-semibold tracking-tight">
            Add {appName} to your Home Screen
          </p>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-raised hover:text-fg">
            <X size={16} />
          </button>
        </div>
        <ol className="mt-4 space-y-2 text-sm text-muted">
          <li className={step}>
            <Share size={18} className="mt-0.5 shrink-0 text-accent-text" aria-hidden="true" />
            <span>
              Tap <strong className="font-medium text-fg">Share</strong>: at the bottom of the screen in Safari, or in the address bar in Chrome.
            </span>
          </li>
          <li className={step}>
            <SquarePlus size={18} className="mt-0.5 shrink-0 text-accent-text" aria-hidden="true" />
            <span>
              Scroll down and tap <strong className="font-medium text-fg">Add to Home Screen</strong>.
            </span>
          </li>
          <li className={step}>
            <Download size={18} className="mt-0.5 shrink-0 text-accent-text" aria-hidden="true" />
            <span>
              Tap <strong className="font-medium text-fg">Add</strong>. {appName} then opens full screen from its icon, like any app.
            </span>
          </li>
        </ol>
      </div>
    </div>,
    document.body
  );
}
