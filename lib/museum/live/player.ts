/**
 * lib/museum/live/player.ts — a visitor's anonymous id for the live Museum Room.
 *
 * Ported from kalamari.arts (lib/minigames/player.ts). There are no accounts,
 * but the live server still needs a steady handle on each visitor, to slow
 * down a flood of chat and to keep a removed visitor out for 30 minutes. So:
 * a random id in an HttpOnly cookie, HMAC-signed. The browser can delete it
 * (and come back as someone new, which no login-free site can prevent) but it
 * can't forge another visitor's. The Worker never sees the id itself, only a
 * hash of it (livePid in token.ts).
 *
 * Signed with MUSEUM_LIVE_SECRET, not AUTH_SECRET: the cookie only matters
 * once the live server is set up, and that secret exists exactly then.
 * Only callable from a Route Handler (Next.js rejects cookie writes elsewhere).
 */
import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const PLAYER_COOKIE = "hz_player";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

function sign(id: string, secret: string): string {
  return createHmac("sha256", secret).update(`player:${id}`).digest("hex").slice(0, 32);
}

/** The id inside a cookie value, or null when it isn't one this site signed. */
export function verifyPlayerCookie(value: string, secret: string): string | null {
  const [id, signature] = value.split(".");
  if (!id || !signature || !/^[0-9a-f]{32}$/.test(id)) return null;
  const expected = Buffer.from(sign(id, secret));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given) ? id : null;
}

/** The visitor's id, minting and setting one when they have none (or a forged one). */
export async function ensurePlayerId(secret: string): Promise<string> {
  const store = await cookies();
  const existing = store.get(PLAYER_COOKIE)?.value;
  const verified = existing ? verifyPlayerCookie(existing, secret) : null;
  if (verified) return verified;

  const id = randomBytes(16).toString("hex");
  store.set(PLAYER_COOKIE, `${id}.${sign(id, secret)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
  return id;
}
