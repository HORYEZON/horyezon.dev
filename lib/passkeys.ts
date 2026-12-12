// lib/passkeys.ts
//
// Fingerprint / Face ID sign-in (v1.12, kalamari.arts'
// Docs/Admin_SignInMethods_121226.md §5): WebAuthn passkeys through
// @simplewebauthn/server. The fingerprint or face never leaves the device; the
// site keeps the passkey's public key (Passkey). Ported from kalamari.arts'
// lib/passkeys.ts for the one env-defined admin: every passkey is the owner's,
// so `userId` stays null and a sign-in only needs to find the key.
//
// - The relying party is the host the request came to: a passkey made on one
//   domain only works there, and only passkeys made on this host are offered
//   or accepted.
// - Each ceremony's challenge rides in a 5-minute, httpOnly cookie signed with
//   AUTH_SECRET, saying what it's for ("register", "layer", "one-tap"). A
//   sign-in challenge works once: a spent one is noted in LoginCode (channel
//   "passkey"), since Auth.js's response can't clear the cookie. That matters
//   for synced passkeys (iCloud Keychain, Google), whose counter stays at 0.
// - Registration asks for a platform authenticator (the phone's or laptop's own
//   fingerprint / face unlock), a discoverable credential (so one-tap can find
//   it) and user verification (the fingerprint or face, not just a tap).
import crypto from "node:crypto";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type AuthenticatorTransportFuture,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { requireDb } from "@/lib/db";
import { env, features } from "@/lib/env";
import { ADMIN_SECURITY_ID, isMissingTable, readAdminSecurity } from "@/lib/security/admin-security";
import { readSignInPolicy } from "@/lib/sign-in-policy";

/** Devices the admin may add (the plan's "up to 10"). */
export const PASSKEY_MAX = 10;
export const PASSKEY_NAME_MAX = 60;

export const CHALLENGE_COOKIE = "horyezon-passkey-challenge";
const CHALLENGE_TTL_SECONDS = 5 * 60;

export type PasskeyPurpose = "register" | "layer" | "one-tap";

interface ChallengeClaim {
  /** The challenge, base64url. */
  c: string;
  p: PasskeyPurpose;
  /** Expires, epoch ms. */
  e: number;
}

function secret(): string {
  if (!env.auth.secret) throw new Error("AUTH_SECRET is not set");
  return env.auth.secret;
}

function sign(payload: string): string {
  return crypto.createHmac("sha256", secret()).update(`passkey-challenge:${payload}`).digest("base64url");
}

export interface RelyingParty {
  rpID: string;
  origin: string;
  rpName: string;
  secure: boolean;
}

/** This site as WebAuthn sees it: the host the browser is on, and its origin. */
export function relyingParty(headers: Headers): RelyingParty {
  const host = (headers.get("x-forwarded-host") ?? headers.get("host") ?? "").split(",")[0].trim().toLowerCase();
  const rpID = host.replace(/:\d+$/, "");
  const local = rpID === "localhost" || rpID === "127.0.0.1";
  const proto = (headers.get("x-forwarded-proto") ?? (local ? "http" : "https")).split(",")[0].trim();
  return { rpID, origin: `${proto}://${host}`, rpName: "horyezon.dev admin", secure: proto === "https" };
}

/** The Set-Cookie for a ceremony's challenge. */
export function challengeCookie(claim: Omit<ChallengeClaim, "e">, rp: RelyingParty) {
  const payload = Buffer.from(JSON.stringify({ ...claim, e: Date.now() + CHALLENGE_TTL_SECONDS * 1000 })).toString("base64url");
  return {
    name: CHALLENGE_COOKIE,
    value: `${payload}.${sign(payload)}`,
    options: {
      httpOnly: true,
      sameSite: "strict" as const,
      secure: rp.secure,
      path: "/",
      maxAge: CHALLENGE_TTL_SECONDS,
    },
  };
}

function cookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

/** The challenge this browser was given for `purpose`, if it's genuine and fresh. */
export function readChallenge(headers: Headers, purpose: PasskeyPurpose): ChallengeClaim | null {
  const raw = cookieValue(headers.get("cookie"), CHALLENGE_COOKIE);
  if (!raw) return null;
  const [payload, mac] = raw.split(".");
  if (!payload || !mac) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  try {
    const claim = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as ChallengeClaim;
    if (claim.p !== purpose || typeof claim.c !== "string" || claim.e < Date.now()) return null;
    return claim;
  } catch {
    return null;
  }
}

/**
 * Notes a sign-in challenge as spent; false if it already was (a replayed
 * answer). Insert-then-count, so two copies racing both lose.
 */
async function spendChallenge(challenge: string): Promise<boolean> {
  const codeHash = crypto.createHmac("sha256", secret()).update(`passkey-spent:${challenge}`).digest("hex");
  const now = new Date();
  const db = requireDb();
  await db.loginCode.create({
    data: {
      email: "",
      channel: "passkey",
      codeHash,
      expiresAt: new Date(now.getTime() + CHALLENGE_TTL_SECONDS * 1000),
      consumedAt: now,
    },
  });
  return (await db.loginCode.count({ where: { channel: "passkey", codeHash } })) === 1;
}

const TRANSPORTS = new Set<AuthenticatorTransportFuture>(["ble", "cable", "hybrid", "internal", "nfc", "smart-card", "usb"]);
function transportsOf(list: string[]): AuthenticatorTransportFuture[] {
  return list.filter((t): t is AuthenticatorTransportFuture => TRANSPORTS.has(t as AuthenticatorTransportFuture));
}

// ── Adding a device ───────────────────────────────────────────────────

export async function registrationOptions(email: string, rp: RelyingParty) {
  const existing = await requireDb().passkey.findMany({ where: { rpId: rp.rpID }, select: { credentialId: true, transports: true } });
  return generateRegistrationOptions({
    rpName: rp.rpName,
    rpID: rp.rpID,
    userName: email,
    userDisplayName: "horyezon.dev admin",
    userID: new TextEncoder().encode(ADMIN_SECURITY_ID),
    attestationType: "none",
    // The same device twice would only be a second name for one key.
    excludeCredentials: existing.map((p) => ({ id: p.credentialId, transports: transportsOf(p.transports) })),
    authenticatorSelection: {
      authenticatorAttachment: "platform",
      residentKey: "required",
      userVerification: "required",
    },
    // ES256 (every phone and Mac) and RS256 (Windows Hello).
    supportedAlgorithmIDs: [-7, -257],
  });
}

export async function savePasskey(response: RegistrationResponseJSON, expectedChallenge: string, rp: RelyingParty, name: string) {
  const verification = await verifyRegistrationResponse({
    response,
    expectedChallenge,
    expectedOrigin: rp.origin,
    expectedRPID: rp.rpID,
    requireUserVerification: true,
  });
  if (!verification.verified) return null;
  const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
  return requireDb().passkey.create({
    data: {
      credentialId: credential.id,
      publicKey: Buffer.from(credential.publicKey),
      counter: BigInt(credential.counter),
      transports: credential.transports ?? response.response.transports ?? [],
      backupEligible: credentialDeviceType === "multiDevice",
      backedUp: credentialBackedUp,
      name: name.slice(0, PASSKEY_NAME_MAX),
      rpId: rp.rpID,
    },
  });
}

// ── Signing in ────────────────────────────────────────────────────────

/** Options for the device's prompt. As a second layer, the devices on this host are listed; one-tap lets the device pick. */
export async function authenticationOptions(rp: RelyingParty, purpose: "layer" | "one-tap") {
  const allow =
    purpose === "layer"
      ? await requireDb().passkey.findMany({ where: { rpId: rp.rpID }, select: { credentialId: true, transports: true } })
      : null;
  return generateAuthenticationOptions({
    rpID: rp.rpID,
    userVerification: "required",
    ...(allow ? { allowCredentials: allow.map((p) => ({ id: p.credentialId, transports: transportsOf(p.transports) })) } : {}),
  });
}

/** The browser's answer, as signIn() posted it (a JSON string), or null. */
export function parseAssertion(raw: string): AuthenticationResponseJSON | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as AuthenticationResponseJSON;
    if (typeof value?.id !== "string" || typeof value.response?.clientDataJSON !== "string") return null;
    return value;
  } catch {
    return null;
  }
}

export type AssertionResult = { ok: true; passkeyId: string } | { ok: false; reason: "bad-passkey" | "unknown-passkey" };

/**
 * Checks a sign-in answer: the challenge this browser was given for `purpose`,
 * a passkey made on this host, and the signature, origin, RP ID and counter.
 * A good one uses up the challenge and updates the counter and "last used".
 */
export async function verifyAssertion(raw: string, headers: Headers, purpose: "layer" | "one-tap"): Promise<AssertionResult> {
  const rp = relyingParty(headers);
  const response = parseAssertion(raw);
  if (!response) return { ok: false, reason: "bad-passkey" };
  const claim = readChallenge(headers, purpose);
  if (!claim) return { ok: false, reason: "bad-passkey" };
  const db = requireDb();
  const row = await db.passkey.findFirst({ where: { credentialId: response.id, rpId: rp.rpID } });
  if (!row) return { ok: false, reason: "unknown-passkey" };
  try {
    const verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge: claim.c,
      expectedOrigin: rp.origin,
      expectedRPID: rp.rpID,
      credential: {
        id: row.credentialId,
        publicKey: new Uint8Array(row.publicKey),
        counter: Number(row.counter),
        transports: transportsOf(row.transports),
      },
      requireUserVerification: true,
    });
    if (!verification.verified) return { ok: false, reason: "bad-passkey" };
    if (!(await spendChallenge(claim.c))) return { ok: false, reason: "bad-passkey" };
    await db.passkey.update({
      where: { id: row.id },
      data: {
        counter: BigInt(verification.authenticationInfo.newCounter),
        backedUp: verification.authenticationInfo.credentialBackedUp,
        lastUsedAt: new Date(),
      },
    });
    return { ok: true, passkeyId: row.id };
  } catch (error) {
    console.error("[passkeys] an answer didn't verify", error instanceof Error ? error.message : error);
    return { ok: false, reason: "bad-passkey" };
  }
}

/**
 * Whether the login page offers "Sign in with Face ID / fingerprint": one-tap
 * is switched on (Admin → Security → Ways to sign in) and a device was added
 * on this host. False without a database, or before `yarn db:push`.
 */
export async function oneTapAvailable(rp: RelyingParty): Promise<boolean> {
  if (!features.database || !features.admin) return false;
  try {
    const row = await readAdminSecurity();
    if (!row || !readSignInPolicy(row.signInPolicy, row).password.oneTapPasskey) return false;
    return (await requireDb().passkey.count({ where: { rpId: rp.rpID } })) > 0;
  } catch (error) {
    if (isMissingTable(error)) return false;
    throw error;
  }
}
