/**
 * lib/auth/confirm-password.ts — "Confirm it's you" for a change to how the
 * admin signs in (v1.12): saving Ways to sign in, adding or removing a Face ID
 * / fingerprint device, adding or removing the phone. The password again, like
 * every two-factor and PIN change since v1.10: a signed-in, unattended laptop
 * mustn't be enough to give someone a new way in. (kalamari.arts also takes an
 * emailed code for accounts with no password; this admin always has one.)
 *
 * Also the speed bump in front of those routes: 20 changes per 15 minutes.
 */
import { verifyPassword } from "@/lib/auth/password";
import { env } from "@/lib/env";
import { jsonError } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

/** Null when the password is right; otherwise the response to send back. */
export async function confirmPassword(password: string | undefined): Promise<Response | null> {
  if (!password) return jsonError(400, "Enter your password to confirm.");
  if (!env.auth.adminPasswordHash || !(await verifyPassword(password, env.auth.adminPasswordHash))) return jsonError(403, "That password isn't right.");
  return null;
}

/** Null while under the limit; otherwise the 429. */
export function securityChangeLimit(): Response | null {
  const limited = rateLimit("admin-security-change", 20, 15 * 60_000);
  return limited.ok ? null : jsonError(429, `Too many changes. Try again in ${limited.retryAfterSec} seconds.`, { retryAfterSec: limited.retryAfterSec });
}
