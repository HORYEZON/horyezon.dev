/**
 * lib/security/pin.ts — the personal PIN at sign-in (v1.10, kalamari.arts' Docs/Admin_LoginSecurity_120626.md):
 * kalamari.arts' lib/pin.ts on the AdminSecurity row. The rules are
 * lib/pin-rules.ts, shared with the browser.
 *
 * A wrong PIN is counted with an atomic increment, so parallel guesses share
 * one count; the fifth sets the 15-minute lock and starts the count again. A
 * right one clears both. While locked, the PIN isn't even compared.
 */
import { requireDb } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { PIN_LOCK_MINUTES, PIN_MAX_ATTEMPTS, PIN_PATTERN } from "@/lib/pin-rules";
import { ADMIN_SECURITY_ID } from "./admin-security";

export type PinCheck =
  | { ok: true }
  | { ok: false; reason: "pin-not-set" }
  | { ok: false; reason: "pin-locked"; until: Date }
  | { ok: false; reason: "bad-pin"; left: number }
  | { ok: false; reason: "pin-locked-now"; until: Date };

export async function checkPinAtSignIn(
  row: { pinHash: string | null; pinLockedUntil: Date | null },
  pin: string,
  now = new Date()
): Promise<PinCheck> {
  if (!row.pinHash) return { ok: false, reason: "pin-not-set" };
  if (row.pinLockedUntil && row.pinLockedUntil > now) return { ok: false, reason: "pin-locked", until: row.pinLockedUntil };

  const db = requireDb();
  if (PIN_PATTERN.test(pin) && (await verifyPassword(pin, row.pinHash))) {
    await db.adminSecurity.update({ where: { id: ADMIN_SECURITY_ID }, data: { pinFailedAttempts: 0, pinLockedUntil: null } });
    return { ok: true };
  }
  const { pinFailedAttempts } = await db.adminSecurity.update({
    where: { id: ADMIN_SECURITY_ID },
    data: { pinFailedAttempts: { increment: 1 } },
    select: { pinFailedAttempts: true },
  });
  if (pinFailedAttempts >= PIN_MAX_ATTEMPTS) {
    const until = new Date(now.getTime() + PIN_LOCK_MINUTES * 60_000);
    await db.adminSecurity.update({ where: { id: ADMIN_SECURITY_ID }, data: { pinFailedAttempts: 0, pinLockedUntil: until } });
    return { ok: false, reason: "pin-locked-now", until };
  }
  return { ok: false, reason: "bad-pin", left: PIN_MAX_ATTEMPTS - pinFailedAttempts };
}
