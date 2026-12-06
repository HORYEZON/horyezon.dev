/**
 * components/museum/hud/SocialDrawer.tsx — the owner's links inside the
 * Museum Room (v1.5): press F (or tap the tab on the left edge) for the
 * social links from Admin → Settings, the email, the Calling Card and About.
 *
 * Ported from kalamari.arts (app/(public)/gallery/museum/components/
 * AboutRoomCorner.tsx): a tab flush against the LEFT edge, vertically
 * centred, that opens a small drawer. The left edge because in landscape the
 * right one holds the look joystick and the jump button, while the left has
 * only the move joystick down in its corner. The drawer is centred on the
 * clear run between the top bar and whatever holds the bottom-left corner
 * (the minimap on a computer, the joystick on a phone: `clearBottom`), and
 * never grows past it: a long list scrolls instead of running into them. In
 * landscape it wraps its icons into rows (the height is short, the width
 * isn't). On a computer a click outside it closes it, like F again or Esc.
 * kalamari shows it only in its About room; this room has one room, so it's
 * there throughout. CSS transitions instead of kalamari's framer-motion,
 * which this site doesn't ship.
 */
"use client";

import { ChevronLeft, ChevronRight, CreditCard, Mail, UserRound } from "lucide-react";
import Link from "next/link";
import { Kbd } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import type { SiteSocial } from "@/lib/content/site";
import { cn } from "@/lib/utils";

export type MuseumProfile = {
  name: string;
  socials: SiteSocial[];
  email: string | null;
  /** The Calling Card's pictures, or null when there isn't one. */
  card: { front: string; back: string | null } | null;
};

/** Whether there's anything for the drawer to hold. */
export const hasProfileLinks = (profile: MuseumProfile | undefined): profile is MuseumProfile =>
  Boolean(profile && (profile.socials.length > 0 || profile.email || profile.card));

export function SocialDrawer({
  profile,
  open,
  onOpenChange,
  onCard,
  isTouch,
  landscape,
  clearBottom,
}: {
  profile: MuseumProfile;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Opens the Calling Card view. */
  onCard: () => void;
  isTouch: boolean;
  landscape: boolean;
  /** Pixels at the bottom-left kept clear (the minimap, or the joystick). */
  clearBottom: number;
}) {
  const slot = "flex size-10 items-center justify-center rounded-full text-white/75 transition-colors hover:bg-white/10 hover:text-white";
  return (
    <>
      {/* A click outside closes it (a computer; on a phone the tab is a deliberate tap either way). */}
      {open && !isTouch ? <div aria-hidden="true" onClick={() => onOpenChange(false)} className="absolute inset-0 z-[36]" /> : null}
      {/* The clear run on the left edge: under the top bar, above the bottom-left corner's HUD. */}
      <div className="pointer-events-none absolute left-0 top-14 z-[37] flex items-center" style={{ bottom: clearBottom }}>
        <button
          type="button"
          onClick={() => onOpenChange(!open)}
          aria-label={open ? "Hide the links" : "Show the links"}
          aria-expanded={open}
          className={cn(
            "pointer-events-auto flex w-7 items-center justify-center rounded-r-xl border border-l-0 border-white/10 bg-black/60 text-white/60 backdrop-blur-md transition-colors hover:bg-black/70 hover:text-white",
            landscape ? "h-12" : "h-16"
          )}
        >
          {open ? <ChevronLeft size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}
        </button>

        {!open && !isTouch ? (
          <p className="ml-1.5 whitespace-nowrap rounded-full bg-black/40 px-3 py-1.5 text-xs text-white/60 backdrop-blur-sm">
            Press <Kbd className="border-white/30 bg-white/10 text-white">F</Kbd> for links
          </p>
        ) : null}

        {open ? (
        <div
          role="region"
          aria-label="Links"
          className={cn(
            "pointer-events-auto flex max-h-full flex-col items-center overflow-y-auto rounded-r-2xl border border-l-0 border-white/10 bg-black/70 backdrop-blur-md motion-safe:animate-[drawer-in_0.2s_ease-out]",
            landscape ? "gap-1 px-2 py-2" : "gap-1 px-2.5 pb-4 pt-3"
          )}
        >
          <span className="mb-1 select-none font-mono text-[9px] uppercase tracking-[0.2em] text-white/40">Connect</span>
          <div className={landscape ? "flex w-[172px] flex-wrap items-center justify-center gap-1" : "flex flex-col items-center gap-1"}>
            {profile.socials.map((social) => (
              <a key={social.url} href={social.url} target="_blank" rel="noopener noreferrer" title={social.label} aria-label={social.label} className={slot}>
                <Icon name={social.icon} size={18} />
              </a>
            ))}
            {profile.email ? (
              <a href={`mailto:${profile.email}`} title={profile.email} aria-label={`Email ${profile.name}`} className={slot}>
                <Mail size={18} strokeWidth={1.6} aria-hidden="true" />
              </a>
            ) : null}
            <span className={cn("h-px bg-white/15", landscape ? "my-0.5 w-full basis-full" : "my-1.5 w-6")} />
            {profile.card ? (
              <button type="button" onClick={onCard} title="Calling card" aria-label="Calling card" className={slot}>
                <CreditCard size={18} aria-hidden="true" />
              </button>
            ) : null}
            <Link href="/about" title="About" aria-label={`About ${profile.name}`} className={slot}>
              <UserRound size={18} aria-hidden="true" />
            </Link>
          </div>
        </div>
        ) : null}
      </div>
    </>
  );
}
