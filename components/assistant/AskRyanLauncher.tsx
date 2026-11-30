/**
 * components/assistant/AskRyanLauncher.tsx — the "Ask Ryan" button on every page.
 *
 * Tiny on purpose: the chat panel itself (AskRyanPanel) is downloaded only
 * when it's first opened, so the assistant costs every page almost nothing
 * (Lighthouse rule).
 *
 * Opens from the floating button, or from anywhere with
 * `window.dispatchEvent(new Event("open-ask-ryan"))`: the ⌘K palette and the
 * home page's button (AskRyanTrigger below) do that.
 *
 * The floating button stays off the Museum Room and the games, where it
 * would sit on the controls; the palette still opens the chat there.
 */
"use client";

import { Sparkles } from "lucide-react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { AssistantWidget } from "@/lib/assistant/widget";

const AskRyanPanel = dynamic(() => import("./AskRyanPanel"), { ssr: false });

export const OPEN_ASK_RYAN = "open-ask-ryan";

/** Pages that fill the screen with their own controls. */
const IMMERSIVE = /^\/(museum|play\/[^/]+)(\/|$)/;

export function AskRyanLauncher({ widget }: { widget: AssistantWidget }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // Once opened, the panel stays mounted (hidden) so the chat isn't lost.
  const [loaded, setLoaded] = useState(false);

  const show = useCallback(() => {
    setLoaded(true);
    setOpen(true);
  }, []);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    window.addEventListener(OPEN_ASK_RYAN, show);
    return () => window.removeEventListener(OPEN_ASK_RYAN, show);
  }, [show]);

  return (
    <>
      {!open && !IMMERSIVE.test(pathname) ? (
        // z-20: under the header (z-40) and the phone menu (z-30), over the page.
        <button
          type="button"
          onClick={show}
          className="fixed bottom-5 right-5 z-20 inline-flex h-11 items-center gap-2 rounded-full border border-line-strong bg-panel/90 px-4 text-sm font-medium text-fg shadow-xl shadow-black/20 backdrop-blur transition-transform hover:scale-[1.03]"
        >
          <Sparkles size={16} className="text-accent-text" aria-hidden="true" />
          {widget.name}
        </button>
      ) : null}
      {loaded ? <AskRyanPanel widget={widget} open={open} onClose={close} /> : null}
    </>
  );
}

/** A button anywhere on the site that opens Ask Ryan. */
export function AskRyanTrigger({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_ASK_RYAN))}>
      {children}
    </button>
  );
}
