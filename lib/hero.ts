/**
 * lib/hero.ts — the name animation's choices (Admin → Hero), shared by the
 * settings schema, the admin form and the animation itself.
 *
 * No dependencies, so the home page's client bundle carries only these few
 * labels with components/home/AnimatedName.tsx.
 */

export const HERO_EFFECTS = ["typewriter", "retype", "scramble", "fade", "wave", "glitch", "none"] as const;
export type HeroEffect = (typeof HERO_EFFECTS)[number];

export const HERO_CURSORS = ["bar", "block", "underscore", "none"] as const;
export type HeroCursor = (typeof HERO_CURSORS)[number];

export const HERO_EFFECT_META: Record<HeroEffect, { label: string; description: string }> = {
  typewriter: { label: "Typewriter", description: "Deletes the name letter by letter, then types it again." },
  retype: { label: "Retype", description: "The name is suddenly gone, then typed again letter by letter." },
  scramble: { label: "Scramble", description: "Letters shuffle into random characters and settle back into the name." },
  fade: { label: "Fade", description: "Letters fade out one after another, then fade back in." },
  wave: { label: "Wave", description: "The letters ripple up and down; the name never leaves." },
  glitch: { label: "Glitch", description: "Every so often the name jolts and splits into colours for a moment." },
  none: { label: "Still", description: "No animation." },
};

/** Effects that draw a typing cursor. */
export const HERO_CURSOR_EFFECTS: ReadonlySet<HeroEffect> = new Set(["typewriter", "retype"]);
