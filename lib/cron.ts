/**
 * lib/cron.ts — who may run the scheduled jobs.
 *
 * Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` by itself when the
 * variable is set; the GitHub Actions schedule sends the same header. The
 * comparison takes the same time whether the guess is close or not, so the
 * secret can't be found a character at a time.
 */
import { createHash, timingSafeEqual } from "node:crypto";

const digest = (value: string) => createHash("sha256").update(value).digest();

export function isCronAuthorized(authorization: string | null, secret: string | undefined): boolean {
  if (!secret || !authorization) return false;
  // Hashing first makes both sides the same length, as timingSafeEqual needs.
  return timingSafeEqual(digest(authorization), digest(`Bearer ${secret}`));
}
