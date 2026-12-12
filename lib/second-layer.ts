// lib/second-layer.ts
//
// Checks the answer to the login's second layer (v1.12, kalamari.arts'
// Docs/Admin_SignInMethods_121226.md §4): the authenticator code, a recovery
// code, the personal PIN, an emailed code, the device's Face ID / fingerprint
// answer or a texted code. auth.ts accepts exactly the layer and the other
// ways switched on for it (Admin → Security → Ways to sign in), and nothing
// else. Ported from kalamari.arts' lib/second-layer.ts, on the AdminSecurity row.
import { requireDb } from "@/lib/db";
import { checkLoginCode } from "@/lib/login-codes";
import { verifyAssertion } from "@/lib/passkeys";
import { ADMIN_SECURITY_ID } from "@/lib/security/admin-security";
import { checkPinAtSignIn } from "@/lib/security/pin";
import { consumeRecoveryCode, verifyTotpToken } from "@/lib/security/totp";
import { acceptedMethods, type SectionInUse } from "@/lib/sign-in-policy";
import type { LoginFailReason, LoginMethod } from "@/lib/login-history/types";

export interface SecondLayerAnswer {
  /** An authenticator code or a recovery code: one box takes either. */
  code: string;
  pin: string;
  emailCode: string;
  /** The browser's WebAuthn answer, as JSON. */
  passkey: string;
  /** A code texted by /api/auth/sms-code. */
  smsCode: string;
}

export type SecondLayerResult =
  | { ok: true; method: LoginMethod }
  /** Nothing was answered: the form's first leg, not a failed try. */
  | { ok: false; missing: true }
  | {
      ok: false;
      missing?: false;
      reason: LoginFailReason;
      method: LoginMethod;
      /** What the login form shows: auth.ts's SecondStepError codes. */
      error: string;
    };

export interface LayerRow {
  totpSecret: string | null;
  totpRecoveryCodes: string[];
  pinHash: string | null;
  pinLockedUntil: Date | null;
}

export async function checkSecondLayer(
  email: string,
  row: LayerRow | null,
  section: SectionInUse,
  answer: SecondLayerAnswer,
  headers: Headers
): Promise<SecondLayerResult> {
  const accepted = acceptedMethods(section);

  if (answer.passkey) {
    if (!accepted.has("passkey")) return { ok: false, reason: "method-off", method: "passkey", error: "method_off" };
    const result = await verifyAssertion(answer.passkey, headers, "layer");
    if (result.ok) return { ok: true, method: "passkey" };
    return { ok: false, reason: result.reason, method: "passkey", error: "passkey_failed" };
  }

  if (answer.pin) {
    if (!accepted.has("pin") || !row) return { ok: false, reason: "method-off", method: "pin", error: "method_off" };
    const result = await checkPinAtSignIn(row, answer.pin);
    if (result.ok) return { ok: true, method: "pin" };
    return {
      ok: false,
      reason: result.reason === "pin-locked-now" ? "pin-locked" : result.reason,
      method: "pin",
      error: result.reason === "bad-pin" ? `wrong_pin_${result.left}` : result.reason === "pin-not-set" ? "pin_not_set" : "pin_locked",
    };
  }

  if (answer.emailCode) {
    if (!accepted.has("email")) return { ok: false, reason: "method-off", method: "email-code", error: "method_off" };
    const result = await checkLoginCode({ email }, "email", answer.emailCode);
    if (result.ok) return { ok: true, method: "email-code" };
    return {
      ok: false,
      reason: result.reason,
      method: "email-code",
      error: result.reason === "bad-email-code" ? `wrong_email_code_${result.left}` : "email_code_expired",
    };
  }

  if (answer.smsCode) {
    if (!accepted.has("sms")) return { ok: false, reason: "method-off", method: "sms-code", error: "method_off" };
    const result = await checkLoginCode({ email }, "sms", answer.smsCode);
    if (result.ok) return { ok: true, method: "sms-code" };
    return result.reason === "bad-email-code"
      ? { ok: false, reason: "bad-sms-code", method: "sms-code", error: `wrong_sms_code_${result.left}` }
      : { ok: false, reason: "sms-code-expired", method: "sms-code", error: "sms_code_expired" };
  }

  if (answer.code) {
    if (accepted.has("authenticator") && /^\d{6}$/.test(answer.code) && row?.totpSecret) {
      if (await verifyTotpToken(answer.code, row.totpSecret)) return { ok: true, method: "authenticator" };
    }
    if (section.recovery && row) {
      const remaining = await consumeRecoveryCode(answer.code, row.totpRecoveryCodes);
      if (remaining !== null) {
        await requireDb().adminSecurity.update({ where: { id: ADMIN_SECURITY_ID }, data: { totpRecoveryCodes: remaining } });
        return { ok: true, method: "recovery-code" };
      }
    }
    return { ok: false, reason: "bad-totp-code", method: "authenticator", error: "invalid_code" };
  }

  return { ok: false, missing: true };
}
