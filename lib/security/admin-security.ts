/**
 * lib/security/admin-security.ts — the one admin's sign-in security row (v1.6,
 * Docs/Admin_LoginSecurity_120626.md): two-factor, its recovery codes, the
 * personal PIN and the last sign-in. The admin itself lives in the
 * environment (auth.ts), so this row is always id "owner".
 *
 * Also hashScrypt(): the same "scrypt:N:r:p:salt:hash" format as
 * lib/auth/password.ts (so its verifyPassword() checks these too), for
 * secrets shorter than a password — a 6–8 digit PIN, a recovery code — with
 * twice the work factor, since there are far fewer to guess.
 */
import { randomBytes, scrypt } from "node:crypto";
import { requireDb } from "@/lib/db";

export const ADMIN_SECURITY_ID = "owner";

export async function readAdminSecurity() {
  return requireDb().adminSecurity.findUnique({ where: { id: ADMIN_SECURITY_ID } });
}

/** The row, made on first use. */
export async function ensureAdminSecurity() {
  return requireDb().adminSecurity.upsert({
    where: { id: ADMIN_SECURITY_ID },
    update: {},
    create: { id: ADMIN_SECURITY_ID },
  });
}

const SHORT_SECRET = { N: 32768, r: 8, p: 1 }; // ~32 MB, ~100 ms a check

export function hashScrypt(secret: string): Promise<string> {
  const salt = randomBytes(16);
  return new Promise((resolve, reject) => {
    scrypt(secret.normalize("NFKC"), salt, 32, { ...SHORT_SECRET, maxmem: 64 * 1024 * 1024 }, (error, key) =>
      error
        ? reject(error)
        : resolve(["scrypt", SHORT_SECRET.N, SHORT_SECRET.r, SHORT_SECRET.p, salt.toString("base64url"), key.toString("base64url")].join(":"))
    );
  });
}
