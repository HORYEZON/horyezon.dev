/**
 * components/museum/hud/KeyGuide.tsx — every key the Museum Room answers to,
 * shown with H (v1.3; kalamari's KeyGuide lists them in its "Click to look
 * around" card, the owner picked a guide on H here). Only the keys whose
 * tool is on are listed.
 */
"use client";

import { X } from "lucide-react";
import { useEffect } from "react";
import type { MuseumTool } from "@/lib/museum/settings";

export function KeyGuide({ tools, chat, thirdPerson, links = false, onClose }: { tools: Record<MuseumTool, boolean>; chat: boolean; thirdPerson: boolean; links?: boolean; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.code === "KeyH") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const keys: Array<[string, string, boolean]> = [
    ["W A S D", "Walk (↑ ↓ too)", true],
    ["← →", "Turn", true],
    ["Mouse", "Look around (click the room first)", true],
    ["Shift", "Run", true],
    ["Space", "Jump", tools.jump],
    ["E", "Open the door you face (Ctrl/⌘: new tab), or look at the calling card", true],
    ["F", "Links: social, email, the calling card, About", links],
    ["M", "Map of the other museums", tools.map],
    ["Q", "Filter Vision", tools.filters],
    ["L", "Light / Dim / Dark", tools.lightModes],
    ["R", "Save a photo", tools.screenshot],
    ["C", "Third person", thirdPerson],
    ["T", "Chat", chat],
    ["H", "This guide", true],
    ["Esc", "Let go of the mouse, close a panel", true],
  ];

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Keys" className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#0b0a0e] p-5 text-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-2 top-2 inline-flex size-9 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white">
          <X size={16} />
        </button>
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/60">Keys · H</p>
        <ul className="mt-3 space-y-2">
          {keys
            .filter(([, , on]) => on)
            .map(([key, label]) => (
              <li key={key} className="flex items-center gap-3 text-sm">
                <kbd className="inline-flex h-7 min-w-14 items-center justify-center rounded-md border border-white/20 bg-white/10 px-2 font-mono text-xs">{key}</kbd>
                <span className="text-white/80">{label}</span>
              </li>
            ))}
        </ul>
        <p className="mt-4 text-xs text-white/60">A gamepad works too: left stick to walk, right stick to look, A to open, Y to jump.</p>
      </div>
    </div>
  );
}
