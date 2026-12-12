/**
 * lib/security/totp.ts — the admin's two-factor (v1.10, kalamari.arts' Docs/Admin_LoginSecurity_120626.md):
 * kalamari.arts' lib/totp.ts, with the recovery codes hashed by scrypt
 * (lib/security/admin-security.ts) instead of bcrypt.
 *
 * otplib v13's functional API: generateSecret / generateURI / verify.
 */
import { generateSecret, generateURI, verify } from "otplib";
import QRCode from "qrcode";
import crypto from "node:crypto";
import { verifyPassword } from "@/lib/auth/password";
import { hashScrypt } from "./admin-security";

const ISSUER = "Horyezon";
// ±30s: one time-step either side of "now", for ordinary clock drift.
const EPOCH_TOLERANCE_SECONDS = 30;
const RECOVERY_CODE_COUNT = 10;

export function generateTotpSecret(): string {
  return generateSecret();
}

export function totpKeyUri(email: string, secret: string): string {
  return generateURI({ issuer: ISSUER, label: email, secret });
}

export function totpQrCodeDataUrl(keyUri: string): Promise<string> {
  return QRCode.toDataURL(keyUri);
}

/** True when `token` is a current (±30 s) code for `secret`. */
export async function verifyTotpToken(token: string, secret: string): Promise<boolean> {
  try {
    const result = await verify({ secret, token, epochTolerance: EPOCH_TOLERANCE_SECONDS });
    return result.valid;
  } catch {
    return false;
  }
}

/** "7K3F-9QXP": no 0/O/1/I, for typing by hand. */
function randomRecoveryCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const part = () => Array.from(crypto.randomBytes(4), (b) => chars[b % chars.length]).join("");
  return `${part()}-${part()}`;
}

/** Plaintext to show once, and the hashes to keep. */
export async function generateRecoveryCodes(): Promise<{ plaintext: string[]; hashed: string[] }> {
  const plaintext = Array.from({ length: RECOVERY_CODE_COUNT }, randomRecoveryCode);
  const hashed = await Promise.all(plaintext.map((code) => hashScrypt(code)));
  return { plaintext, hashed };
}

/** The remaining hashes with the matching one removed (single use), or null when none matched. */
export async function consumeRecoveryCode(code: string, hashed: string[]): Promise<string[] | null> {
  const normalized = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(normalized)) return null;
  for (let i = 0; i < hashed.length; i++) {
    if (await verifyPassword(normalized, hashed[i])) return [...hashed.slice(0, i), ...hashed.slice(i + 1)];
  }
  return null;
}
