/**
 * lib/marquee.ts — the marquee's choices and its schedule rule, shared by the
 * admin registry, the site's strip (components/site/MarqueeBar.tsx) and the
 * tests. Ported from kalamari.arts' lib/marquee.ts, trimmed to this site:
 * its colours, sizes and separators.
 */

export const MARQUEE_SIZES = [
  { value: "xs", label: "Extra small", css: "0.6875rem" },
  { value: "sm", label: "Small", css: "0.8125rem" },
  { value: "md", label: "Medium", css: "0.9375rem" },
  { value: "lg", label: "Large", css: "1.125rem" },
] as const;

export const MARQUEE_SEPARATORS = ["✦", "•", "—", "/", "★", "◆", "~"] as const;

/** Seconds per loop: the admin's limits. */
export const MARQUEE_MIN_SPEED = 5;
export const MARQUEE_MAX_SPEED = 120;

/** The font size for a size name; unknown names get Small. */
export function marqueeFontSize(size: string): string {
  return (MARQUEE_SIZES.find((option) => option.value === size) ?? MARQUEE_SIZES[1]).css;
}

/** A speed the strip can use: whole seconds within the limits. */
export function marqueeSpeed(seconds: number): number {
  return Math.min(MARQUEE_MAX_SPEED, Math.max(MARQUEE_MIN_SPEED, Math.round(seconds) || 30));
}

/**
 * Showing today? Both ends are days (from the admin's date field) and both
 * count: a line shown "until Dec 25" still shows all of Dec 25 (Manila time,
 * the owner's day).
 */
export function isMarqueeLive(item: { startsAt: string | null; endsAt: string | null }, today: string): boolean {
  const from = item.startsAt?.slice(0, 10);
  const until = item.endsAt?.slice(0, 10);
  return (!from || today >= from) && (!until || today <= until);
}
