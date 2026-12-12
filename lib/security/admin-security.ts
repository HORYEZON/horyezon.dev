/**
 * lib/security/admin-security.ts — the one admin's sign-in security row (v1.10,
 * kalamari.arts' Docs/Admin_LoginSecurity_120626.md): two-factor, its recovery codes, the
 * personal PIN and the last sign-in. The admin itself lives in the
 * environment (auth.ts), so this row is always id "owner".
 *
 * A database that's connected but doesn't have this table yet (DATABASE_URL
 * set before `yarn db:push`) reads as "no row": no table means two-factor
 * can't have been turned on, so the admin signs in with the password alone,
 * exactly as before v1.10, instead of not at all. Any other database error is
 * thrown: once two-factor may be on, a sign-in must never skip it because the
 * row couldn't be read.
 *
 * Also hashScrypt(): the same "scrypt:N:r:p:salt:hash" format as
 * lib/auth/password.ts (so its verifyPassword() checks these too), for
 * secrets shorter than a password — a 6–8 digit PIN, a recovery code — with
 * twice the work factor, since there are far fewer to guess.
 */
import { randomBytes, scrypt } from "node:crypto";
import { requireDb } from "@/lib/db";

export const ADMIN_SECURITY_ID = "owner";

/** Prisma's P2021: the database is reachable, but `yarn db:push` hasn't created the table. */
export function isMissingTable(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === "P2021";
}

/** The row, or null when there's none yet, including when its table doesn't exist yet. */
export async function readAdminSecurity() {
  try {
    return await requireDb().adminSecurity.findUnique({ where: { id: ADMIN_SECURITY_ID } });
  } catch (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
}

/** False while the database lacks v1.10's tables, so Admin → Security says to run `yarn db:push`. */
export async function securityTablesReady(): Promise<boolean> {
  try {
    await requireDb().adminSecurity.findFirst({ select: { id: true } });
    return true;
  } catch (error) {
    return !isMissingTable(error);
  }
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
