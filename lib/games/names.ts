/**
 * lib/games/names.ts — the name a player puts on the leaderboard.
 *
 * 2–16 letters, numbers, spaces, dots, dashes or underscores. A short list of
 * words is refused outright; anything else that slips through can be renamed
 * or removed in Admin → Arcade scores.
 */
const BLOCKED = ["fuck", "shit", "bitch", "cunt", "nigg", "fag", "puta", "gago", "tangina", "bobo", "ulol", "kupal"];

export const NAME_RULE = "2–16 letters, numbers, spaces, . _ or -";

export function cleanPlayerName(input: string): string | null {
  const name = input.normalize("NFKC").replace(/\s+/g, " ").trim();
  if (name.length < 2 || name.length > 16) return null;
  if (!/^[\p{L}\p{N} ._-]+$/u.test(name)) return null;
  const squashed = name.toLowerCase().replace(/[^a-z]/g, "");
  if (BLOCKED.some((word) => squashed.includes(word))) return null;
  return name;
}
