/**
 * lib/museum/live/config.ts — Multiplayer's settings (Admin → Multiplayer).
 *
 * Ported from kalamari.arts (lib/museum/live/config.ts). There they're a JSON
 * string column on the museum's row; here they're the `live` section of the
 * site settings (lib/content/site.ts validates it, content/site.ts holds the
 * defaults), so adding them needed no database change.
 *
 * The same object is pushed to the live server on every save: it filters chat
 * with the word lists and enforces the cap and slow mode there, where no
 * visitor can skip them. Visitors only ever receive LivePublicConfig, never
 * the word lists.
 *
 * Framework-free: the admin page, the API routes, the museum page and the
 * Worker (workers/horyezon-live) all import it.
 */

export const LIVE_CAP_MIN = 2;
export const LIVE_CAP_MAX = 100;
export const LIVE_CAP_DEFAULT = 50;
export const LIVE_SLOW_MIN = 1;
export const LIVE_SLOW_MAX = 30;
export const LIVE_SLOW_DEFAULT = 2;
/** The admin's own lists: how many words, and how long each may be. */
export const LIVE_WORDS_MAX = 500;
export const LIVE_WORD_MAX_LENGTH = 40;

// A type, not an interface: Prisma's JSON column only takes object types it can index (the settings document holds this).
export type LiveConfig = {
  /** Visitors in the Museum Room at the same time see each other, with name tags. */
  enabled: boolean;
  /** The chat panel (and the speech bubbles, when `bubbles` is on too). */
  chat: boolean;
  /** A visitor's last chat line floats over their character for a few seconds. */
  bubbles: boolean;
  /** "My character" and third person (C): visitors see their own character. Works with Multiplayer off too. */
  thirdPerson: boolean;
  /** Visitors at once; past it, newcomers still visit, alone ("The room is full"). */
  cap: number;
  /** The least time between two chat lines from one visitor, in seconds. */
  slowModeSeconds: number;
  /** The built-in English, Filipino and Bisaya list (lib/museum/live/defaultWords.ts). */
  useDefaultWords: boolean;
  /** The admin's own words and phrases, hidden as ##### wherever a visitor types them. */
  blockedWords: string[];
  /** Words never hidden, even when the built-in list has them. */
  allowedWords: string[];
  /** Links (https://…, www…, something.com) show as ##### too. */
  hideLinks: boolean;
  /** Date.now() of the last save: the Worker compares it with the copy it holds. */
  version: number;
};

/** What a visitor's browser receives (the museum page → MuseumStage). */
export interface LivePublicConfig {
  enabled: boolean;
  chat: boolean;
  bubbles: boolean;
  thirdPerson: boolean;
  slowModeSeconds: number;
}

/**
 * The defaults: Multiplayer off until the owner has deployed the live server
 * and switched it on; "My character" and third person on from the start, since
 * they work without the server.
 */
export const DEFAULT_LIVE_CONFIG: LiveConfig = {
  enabled: false,
  chat: true,
  bubbles: true,
  thirdPerson: true,
  cap: LIVE_CAP_DEFAULT,
  slowModeSeconds: LIVE_SLOW_DEFAULT,
  useDefaultWords: true,
  blockedWords: [],
  allowedWords: [],
  hideLinks: true,
  version: 0,
};

/** The live server's state before this site has pushed its settings: nobody gets in. */
export const OFF_LIVE_CONFIG: LiveConfig = { ...DEFAULT_LIVE_CONFIG, thirdPerson: false };

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function int(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/** One word or phrase: trimmed, inner spaces collapsed, at most LIVE_WORD_MAX_LENGTH, or null when empty. */
export function cleanWord(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const word = value.replace(/\s+/g, " ").trim().slice(0, LIVE_WORD_MAX_LENGTH).trim();
  return word.length > 0 ? word : null;
}

/** A word list: cleaned, de-duplicated without regard to case, capped. */
export function cleanWordList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    const word = cleanWord(item);
    if (!word) continue;
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(word);
    if (out.length >= LIVE_WORDS_MAX) break;
  }
  return out;
}

/** Splits pasted text ("one, two\nthree") into words for the admin's word inputs. */
export function splitWords(text: string): string[] {
  return text
    .split(/[,\n;]+/)
    .map((part) => cleanWord(part))
    .filter((part): part is string => part !== null);
}

/** Anything (a request body, a stored blob) to a complete, valid config. Missing fields take `base`'s. */
export function sanitizeLiveConfig(input: unknown, base: LiveConfig = DEFAULT_LIVE_CONFIG): LiveConfig {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  return {
    enabled: bool(raw.enabled, base.enabled),
    chat: bool(raw.chat, base.chat),
    bubbles: bool(raw.bubbles, base.bubbles),
    thirdPerson: bool(raw.thirdPerson, base.thirdPerson),
    cap: int(raw.cap, LIVE_CAP_MIN, LIVE_CAP_MAX, base.cap),
    slowModeSeconds: int(raw.slowModeSeconds, LIVE_SLOW_MIN, LIVE_SLOW_MAX, base.slowModeSeconds),
    useDefaultWords: bool(raw.useDefaultWords, base.useDefaultWords),
    blockedWords: "blockedWords" in raw ? cleanWordList(raw.blockedWords) : base.blockedWords,
    allowedWords: "allowedWords" in raw ? cleanWordList(raw.allowedWords) : base.allowedWords,
    hideLinks: bool(raw.hideLinks, base.hideLinks),
    version: int(raw.version, 0, Number.MAX_SAFE_INTEGER, base.version),
  };
}

/** The visitor's share: switches only. `serverReady` is false while the site has no live server set up. */
export function publicLiveConfig(config: LiveConfig, serverReady: boolean): LivePublicConfig {
  const enabled = config.enabled && serverReady;
  return {
    enabled,
    chat: enabled && config.chat,
    bubbles: enabled && config.chat && config.bubbles,
    thirdPerson: config.thirdPerson,
    slowModeSeconds: config.slowModeSeconds,
  };
}

/** Nothing on at all (the foyer, a page without the settings). */
export const NO_LIVE: LivePublicConfig = publicLiveConfig(OFF_LIVE_CONFIG, false);

/** The one room's name, as the chat's reports and Admin → Multiplayer say where a visitor is. */
export const LIVE_ROOM_NAME = "Museum Room";
