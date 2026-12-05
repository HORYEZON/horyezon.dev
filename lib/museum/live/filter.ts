/**
 * lib/museum/live/filter.ts — Multiplayer's word filter.
 *
 * Ported from kalamari.arts (lib/museum/live/filter.ts) unchanged. A blocked
 * word in a chat line, a speech bubble or a name shows as one # per letter
 * ("you are a ####"), the way Roblox does it: the line still goes out, the
 * word doesn't. Links are hidden the same way.
 *
 * It runs in the live server (workers/horyezon-live), where no visitor can skip
 * it, and in Admin → Multiplayer's "Try it" box, so the owner sees exactly what
 * visitors will.
 *
 * How a word is found (see defaultWords.ts for the list):
 * - Whole words only, so "ass" never catches "class" or "assess".
 * - Accents dropped and look-alikes read as letters: "sh1t", "@ss", "$hit".
 * - Any letter may be stretched: "fuuuuck", "gaaago".
 * - Common endings count: "bitches", "fucking", "bobong", "gagoka".
 * - Phrases match across spaces ("putang ina") and glued ("putangina").
 * - Letters spaced or dotted apart are joined back up: "f u c k", "g.a.g.o".
 * - An entry starting with "*" is also found inside longer words.
 * - The "always allow" list wins over everything.
 *
 * Pure and framework-free (no DOM, no Node): the Worker bundles it as is.
 */

import { DEFAULT_BLOCKED_WORDS } from "./defaultWords";

/** Endings a blocked word may carry and still be blocked: English, then Filipino. */
const ENDINGS = ["s", "es", "ed", "d", "er", "ers", "r", "ing", "ings", "in", "y", "ie", "ies", "z", "a", "ng", "mo", "ka", "an", "han", "hin"];

/** Look-alike characters read as the letter they stand for. */
const LOOK_ALIKES: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "8": "b",
  "@": "a",
  $: "s",
  "!": "i",
  "|": "l",
};

/** A word token: letters, digits and the look-alike symbols. */
const TOKEN = /[\p{L}\p{N}@$!|]+/gu;

/** Links: a scheme or www., or a bare domain on a common ending (discord.gg, site.com/x). */
const LINK = new RegExp(
  [
    String.raw`\b(?:https?:\/\/|www\.)\S+`,
    String.raw`\b[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9-]{1,63})*\.(?:com|net|org|io|ph|co|me|gg|xyz|app|dev|ly|tv|info|biz|site|online|link|shop|store|club|top|us|uk|ca|au|de|fr|jp|kr|cn|ru|to|cc|ws|be|it|nl|ai|so|fm|in|id|sg|my|vn|th|tk|ml|ga|gl|gd)\b(?:\/\S*)?`,
  ].join("|"),
  "gi"
);

export interface FilterWords {
  useDefaultWords: boolean;
  blockedWords: readonly string[];
  allowedWords: readonly string[];
  hideLinks: boolean;
}

interface Term {
  /** Anchored: the whole token (or the joined tokens of a phrase) is this word, maybe stretched, maybe with an ending. */
  whole: RegExp;
  /** For a phrase: its words glued together, as one token ("putangina"). Null for one word. */
  glued: RegExp | null;
  /** For a "*" entry: found anywhere inside a token. */
  inside: RegExp | null;
  /** How many tokens the phrase spans (1 for a word). */
  words: number;
}

export interface WordFilter {
  terms: Term[];
  allowed: Set<string>;
  hideLinks: boolean;
}

/** Lower-case, accents dropped, look-alikes read as letters. */
export function normalizeWord(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[0-9@$!|]/g, (c) => LOOK_ALIKES[c] ?? c);
}

function escape(ch: string): string {
  return ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** "fuck" → "f+u+c+k+": each letter may repeat. */
function stretchy(word: string): string {
  return Array.from(word)
    .map((ch) => `${escape(ch)}+`)
    .join("");
}

const ENDING_GROUP = `(?:${ENDINGS.join("|")})?`;

function compileTerm(entry: string): Term | null {
  const inside = entry.startsWith("*");
  const words = normalizeWord(inside ? entry.slice(1) : entry)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  if (words.length === 0) return null;
  // One letter is too little to block on its own.
  if (words.length === 1 && Array.from(words[0]).length < 2) return null;
  const joined = words.map(stretchy).join(" ");
  const glued = words.map(stretchy).join("");
  return {
    whole: new RegExp(`^${joined}${ENDING_GROUP}$`, "u"),
    glued: words.length > 1 ? new RegExp(`^${glued}${ENDING_GROUP}$`, "u") : null,
    inside: inside ? new RegExp(glued, "u") : null,
    words: words.length,
  };
}

/** Compiles the lists once; the Worker keeps the result until the admin saves again. */
export function buildWordFilter(words: FilterWords): WordFilter {
  const entries = [...(words.useDefaultWords ? DEFAULT_BLOCKED_WORDS : []), ...words.blockedWords];
  const seen = new Set<string>();
  const terms: Term[] = [];
  for (const entry of entries) {
    const key = entry.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const term = compileTerm(key);
    if (term) terms.push(term);
  }
  const allowed = new Set(words.allowedWords.map((word) => normalizeWord(word.trim())).filter(Boolean));
  return { terms, allowed, hideLinks: words.hideLinks };
}

interface Token {
  start: number;
  end: number;
  norm: string;
}

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const match of text.matchAll(TOKEN)) {
    let start = match.index ?? 0;
    let end = start + match[0].length;
    // "!" and "|" stand for letters only inside a word: "shit!" ends at the t.
    while (start < end && (text[start] === "!" || text[start] === "|")) start++;
    while (end > start && (text[end - 1] === "!" || text[end - 1] === "|")) end--;
    if (end <= start) continue;
    tokens.push({ start, end, norm: normalizeWord(text.slice(start, end)) });
  }
  return tokens;
}

function isLetterRun(token: Token): boolean {
  return Array.from(token.norm).length === 1 && /\p{L}/u.test(token.norm);
}

export interface FilterResult {
  text: string;
  /** How many words or links were hidden. */
  hits: number;
}

/** The text with every blocked word and (if set) every link shown as #s. */
export function censorText(text: string, filter: WordFilter): FilterResult {
  const masked: Array<[number, number]> = [];
  const tokens = tokenize(text);
  const allowed = (token: Token) => filter.allowed.has(token.norm);

  for (const term of filter.terms) {
    for (let i = 0; i + term.words <= tokens.length; i++) {
      const window = tokens.slice(i, i + term.words);
      if (window.some(allowed)) continue;
      if (term.whole.test(window.map((t) => t.norm).join(" "))) {
        masked.push([window[0].start, window[window.length - 1].end]);
      }
    }
    if (term.glued || term.inside) {
      for (const token of tokens) {
        if (allowed(token)) continue;
        if ((term.glued && term.glued.test(token.norm)) || (term.inside && term.inside.test(token.norm))) {
          masked.push([token.start, token.end]);
        }
      }
    }
  }

  // Letters spaced or dotted apart: "f u c k", "g.a.g.o". Every stretch of a
  // run of single letters is tried as one word.
  for (let i = 0; i < tokens.length; ) {
    if (!isLetterRun(tokens[i])) {
      i++;
      continue;
    }
    let j = i;
    while (j < tokens.length && isLetterRun(tokens[j])) j++;
    if (j - i >= 3) {
      for (let a = i; a < j; a++) {
        for (let b = a + 2; b <= j; b++) {
          const word = tokens
            .slice(a, b)
            .map((t) => t.norm)
            .join("");
          if (filter.terms.some((term) => term.words === 1 && (term.whole.test(word) || (term.inside?.test(word) ?? false)))) {
            masked.push([tokens[a].start, tokens[b - 1].end]);
          }
        }
      }
    }
    i = j;
  }

  if (filter.hideLinks) {
    for (const match of text.matchAll(LINK)) {
      const start = match.index ?? 0;
      masked.push([start, start + match[0].length]);
    }
  }

  if (masked.length === 0) return { text, hits: 0 };

  const hide = new Uint8Array(text.length);
  for (const [start, end] of masked) hide.fill(1, start, end);
  let out = "";
  let index = 0;
  for (const ch of text) {
    out += hide[index] && !/\s/.test(ch) ? "#" : ch;
    index += ch.length;
  }
  return { text: out, hits: masked.length };
}
