/**
 * lib/auth/password.ts — hashing and checking the admin password.
 *
 * scrypt from Node's own crypto (no native dependency), stored as
 *
 *   scrypt:<N>:<r>:<p>:<salt, base64url>:<hash, base64url>
 *
 * Why not bcrypt's "$2b$10$…": Next.js's .env loader expands "$NAME", so a
 * bcrypt hash pasted into .env gets silently mangled. This format has no "$".
 *
 * Make one with `yarn admin:password` (scripts/admin-password.ts).
 */
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

const DEFAULTS = { N: 16384, r: 8, p: 1 }; // ~16 MB of memory, ~50 ms per check
const KEY_LENGTH = 32;
const PREFIX = "scrypt";

function derive(password: string, salt: Buffer, options: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, KEY_LENGTH, { ...options, maxmem: 64 * 1024 * 1024 }, (error, key) =>
      error ? reject(error) : resolve(key)
    );
  });
}

export async function hashPassword(password: string): Promise<string> {
  if (password.length < 12) throw new Error("Use at least 12 characters.");
  const salt = randomBytes(16);
  const key = await derive(password, salt, DEFAULTS);
  return [PREFIX, DEFAULTS.N, DEFAULTS.r, DEFAULTS.p, salt.toString("base64url"), key.toString("base64url")].join(":");
}

/** True when `password` matches `stored`. Never throws: a malformed hash is just "no". */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split(":");
  if (parts.length !== 6 || parts[0] !== PREFIX) return false;
  const [, n, r, p, saltText, hashText] = parts;
  try {
    const expected = Buffer.from(hashText, "base64url");
    const key = await derive(password, Buffer.from(saltText, "base64url"), { N: Number(n), r: Number(r), p: Number(p) });
    // Constant-time compare, so response timing doesn't hint at how close a guess was.
    return expected.length === key.length && timingSafeEqual(expected, key);
  } catch {
    return false;
  }
}
