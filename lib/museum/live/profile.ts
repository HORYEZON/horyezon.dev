/**
 * lib/museum/live/profile.ts — a visitor's character: their name and look.
 *
 * Ported from kalamari.arts (lib/museum/live/profile.ts) as is. There is no
 * login: the profile lives in localStorage on the visitor's own device
 * (profileStorage.ts) and is sent to the live server on connect so others can
 * see it. Nothing about it is stored on a server.
 *
 * Every field is whitelisted (styles) or a #rrggbb colour, here and in the
 * Worker, so a hand-made message can't put anything else on anyone's screen.
 * Framework-free: the Worker bundles this file.
 */

export const HAIR_STYLES = ["short", "long", "bun", "curly", "spiky", "none"] as const;
export const FACES = ["smile", "grin", "cool", "wow"] as const;
export const TOP_STYLES = ["tee", "long", "hoodie", "tank"] as const;
export const BOTTOM_STYLES = ["pants", "shorts", "skirt"] as const;
export const HATS = ["none", "cap", "beanie", "glasses", "headphones", "crown", "flower"] as const;

export type HairStyle = (typeof HAIR_STYLES)[number];
export type Face = (typeof FACES)[number];
export type TopStyle = (typeof TOP_STYLES)[number];
export type BottomStyle = (typeof BOTTOM_STYLES)[number];
export type Hat = (typeof HATS)[number];

export interface AvatarLook {
  skin: string;
  hair: HairStyle;
  hairColor: string;
  face: Face;
  top: TopStyle;
  topColor: string;
  bottom: BottomStyle;
  bottomColor: string;
  shoes: string;
  hat: Hat;
  /** The name tag's text colour. */
  tag: string;
}

export interface LiveProfile {
  name: string;
  look: AvatarLook;
}

export const NAME_MIN = 2;
export const NAME_MAX = 20;

export const HAIR_LABELS: Record<HairStyle, string> = { short: "Short", long: "Long", bun: "Bun", curly: "Curly", spiky: "Spiky", none: "None" };
export const FACE_LABELS: Record<Face, string> = { smile: "Smile", grin: "Grin", cool: "Cool", wow: "Wow" };
export const TOP_LABELS: Record<TopStyle, string> = { tee: "T-shirt", long: "Long sleeves", hoodie: "Hoodie", tank: "Tank top" };
export const BOTTOM_LABELS: Record<BottomStyle, string> = { pants: "Pants", shorts: "Shorts", skirt: "Skirt" };
export const HAT_LABELS: Record<Hat, string> = {
  none: "None",
  cap: "Cap",
  beanie: "Beanie",
  glasses: "Glasses",
  headphones: "Headphones",
  crown: "Crown",
  flower: "Flower",
};

/** Swatches for the customizer; any other #rrggbb is fine too. */
export const SKIN_TONES = ["#f6d7c3", "#eac0a2", "#d9a37f", "#c68a62", "#a86b45", "#8a5434", "#6a3e25", "#4a2a18"];
export const HAIR_COLORS = ["#1b1410", "#3b2417", "#6b4423", "#a8733a", "#d9b26a", "#e8e2d4", "#b23a48", "#5a6ee0"];
export const CLOTH_COLORS = ["#f4f1ea", "#1f2430", "#d8463c", "#f2a33a", "#f1d64b", "#3fa46a", "#3c7be0", "#7b4fd0", "#e46aa6", "#8a6a4a"];
// The first tag colour is the logo's sky; the rest are bright enough to read on the dark plate.
export const TAG_COLORS = ["#7ad6fa", "#ffffff", "#ffd166", "#06d6a0", "#f72585", "#ff8c42", "#b5e48c", "#cdb4db"];

const HEX = /^#[0-9a-f]{6}$/i;

export function isHex(value: unknown): value is string {
  return typeof value === "string" && HEX.test(value);
}

function pick<T extends string>(list: readonly T[], value: unknown, fallback: T): T {
  return typeof value === "string" && (list as readonly string[]).includes(value) ? (value as T) : fallback;
}

function colour(value: unknown, fallback: string): string {
  return isHex(value) ? value.toLowerCase() : fallback;
}

export const DEFAULT_LOOK: AvatarLook = {
  skin: SKIN_TONES[2],
  hair: "short",
  hairColor: HAIR_COLORS[1],
  face: "smile",
  top: "tee",
  topColor: CLOTH_COLORS[6],
  bottom: "pants",
  bottomColor: CLOTH_COLORS[1],
  shoes: CLOTH_COLORS[0],
  hat: "none",
  tag: TAG_COLORS[0],
};

/** Anything to a valid look; each bad or missing field takes the default's. */
export function sanitizeLook(input: unknown): AvatarLook {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  return {
    skin: colour(raw.skin, DEFAULT_LOOK.skin),
    hair: pick(HAIR_STYLES, raw.hair, DEFAULT_LOOK.hair),
    hairColor: colour(raw.hairColor, DEFAULT_LOOK.hairColor),
    face: pick(FACES, raw.face, DEFAULT_LOOK.face),
    top: pick(TOP_STYLES, raw.top, DEFAULT_LOOK.top),
    topColor: colour(raw.topColor, DEFAULT_LOOK.topColor),
    bottom: pick(BOTTOM_STYLES, raw.bottom, DEFAULT_LOOK.bottom),
    bottomColor: colour(raw.bottomColor, DEFAULT_LOOK.bottomColor),
    shoes: colour(raw.shoes, DEFAULT_LOOK.shoes),
    hat: pick(HATS, raw.hat, DEFAULT_LOOK.hat),
    tag: colour(raw.tag, DEFAULT_LOOK.tag),
  };
}

/**
 * A name as typed to the name shown: control characters and anything outside
 * letters, digits, spaces and a few marks dropped, spaces collapsed, cut to
 * NAME_MAX. Returns "" when too short: the caller falls back to "Visitor 1234".
 * The Worker hides blocked words in it (filter.ts) on top of this.
 */
export function cleanName(input: unknown): string {
  if (typeof input !== "string") return "";
  const name = Array.from(
    input
      .normalize("NFC")
      .replace(/[^\p{L}\p{M}\p{N} _.'-]/gu, "")
      .replace(/\s+/g, " ")
      .trim()
  )
    .slice(0, NAME_MAX)
    .join("")
    .trim();
  return Array.from(name).length >= NAME_MIN ? name : "";
}

/** "Visitor 4821" for someone who never picked a name; stable per id. */
export function fallbackName(seed: string): string {
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return `Visitor ${1000 + (hash % 9000)}`;
}

function any<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

/** A random look for a first visit, so a crowd doesn't all look the same. */
export function randomLook(): AvatarLook {
  return {
    skin: any(SKIN_TONES),
    hair: any(HAIR_STYLES.filter((h) => h !== "none")),
    hairColor: any(HAIR_COLORS),
    face: any(FACES),
    top: any(TOP_STYLES),
    topColor: any(CLOTH_COLORS),
    bottom: any(BOTTOM_STYLES),
    bottomColor: any(CLOTH_COLORS),
    shoes: any(CLOTH_COLORS),
    hat: Math.random() < 0.5 ? "none" : any(HATS),
    tag: TAG_COLORS[0],
  };
}
