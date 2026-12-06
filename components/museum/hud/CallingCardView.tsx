/**
 * components/museum/hud/CallingCardView.tsx — the Calling Card up close, from
 * inside the Museum Room (v1.5): E (or Open) at the card on the wall, or the
 * card button in the F drawer. The same card as About
 * (components/site/CallingCard.tsx): flip it, and download each side.
 * Dressed like the room's other panels (the key guide, the map).
 */
"use client";

import { X } from "lucide-react";
import { useEffect } from "react";
import { CallingCard } from "@/components/site/CallingCard";
import type { MuseumProfile } from "./SocialDrawer";

export function CallingCardView({ profile, onClose }: { profile: MuseumProfile & { card: NonNullable<MuseumProfile["card"]> }; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Calling card" className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#0b0a0e] p-5 text-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-2 top-2 inline-flex size-9 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white">
          <X size={16} />
        </button>
        <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.16em] text-white/60">Calling card</p>
        <CallingCard front={profile.card.front} back={profile.card.back} name={profile.name} dark />
      </div>
    </div>
  );
}
