// lib/sign-in-policy-server.ts
//
// The server side of lib/sign-in-policy.ts (v1.12): what the admin has set up,
// its policy, and what the login asks for. Used by sign-in (auth.ts,
// lib/second-layer.ts), the login page's pre-check and Admin → Security.
// Ported from kalamari.arts' lib/sign-in-policy-server.ts, on the AdminSecurity
// row instead of a user (no row yet = nothing set up).
import { requireDb } from "@/lib/db";
import { isMailConfigured } from "@/lib/mail";
import { isSmsConfigured } from "@/lib/sms";
import {
  METHOD_NAMES,
  readSignInPolicy,
  sectionInUse,
  type MethodsSetUp,
  type SectionInUse,
  type SignInMethod,
  type SignInPolicy,
} from "@/lib/sign-in-policy";

/** The AdminSecurity columns the policy reads. */
export interface PolicyRow {
  totpEnabled: boolean;
  totpSecret: string | null;
  totpRecoveryCodes: string[];
  pinHash: string | null;
  signInPolicy: unknown;
  phone: string | null;
  phoneVerifiedAt: Date | null;
}

/** Every passkey is the one admin's (lib/passkeys.ts). */
export function passkeyCount(): Promise<number> {
  return requireDb().passkey.count();
}

export function methodsSetUp(row: PolicyRow | null, passkeys: number): MethodsSetUp {
  const authenticator = Boolean(row?.totpEnabled && row.totpSecret);
  return {
    authenticator,
    recovery: authenticator && (row?.totpRecoveryCodes.length ?? 0) > 0,
    pin: Boolean(row?.pinHash),
    email: isMailConfigured(),
    passkey: passkeys > 0,
    sms: Boolean(row?.phone && row.phoneVerifiedAt) && isSmsConfigured(),
  };
}

export function policyOf(row: PolicyRow | null): SignInPolicy {
  return readSignInPolicy(row?.signInPolicy ?? null, { totpEnabled: Boolean(row?.totpEnabled) });
}

export function sectionFor(row: PolicyRow | null, passkeys: number): SectionInUse {
  return sectionInUse(policyOf(row), "password", methodsSetUp(row, passkeys));
}

/**
 * Why a method can't be removed right now, or null: it's a saved policy's
 * layer. With no saved policy the defaults follow what's set up, so turning
 * the authenticator off still turns two-factor off, as before v1.12.
 */
export function layerBlocker(row: PolicyRow | null, method: SignInMethod): string | null {
  if (row?.signInPolicy == null) return null;
  if (policyOf(row).password.layer !== method) return null;
  return `${METHOD_NAMES[method]} is the second layer after your password. Pick another one first (Admin → Security → Ways to sign in).`;
}
