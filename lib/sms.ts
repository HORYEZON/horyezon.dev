// lib/sms.ts
//
// Text a code (SMS, v1.12, kalamari.arts' Docs/Admin_SignInMethods_121226.md
// §6) through Semaphore's OTP route (https://semaphore.co/docs, read 12/12/26).
// Ported from kalamari.arts' lib/sms.ts, reading its settings from lib/env.ts.
//
//   POST {base}/otp  apikey, number, message (with "{otp}" where the code
//   goes), code (ours: 6 digits), sendername (optional: the account's
//   registered one otherwise). 2 credits a text (about ₱1.12); not rate
//   limited by Semaphore; Philippine numbers only.
//
// The answer is an array with the message, including `code`: the code that
// was actually sent. The caller stores that one, so sign-in works even if
// Semaphore ever made up its own instead of using ours.
//
// Off until SEMAPHORE_API_KEY is set (the owner's account): every SMS choice
// in Admin → Security stays greyed out until then. SEMAPHORE_API_URL is for
// local tests only.
import { env, features } from "@/lib/env";

/** Texts a day, sign-in and confirming a number together: each one costs. */
export const SMS_DAILY_LIMIT = 20;

export function isSmsConfigured(): boolean {
  return features.sms;
}

/**
 * A Philippine mobile as Semaphore takes it, 639XXXXXXXXX, from what a person
 * types: 09171234567, 9171234567, +63 917 123 4567, 63-917-123-4567. Null
 * when it isn't one.
 */
export function normalizePhPhone(input: string): string | null {
  const digits = input.replace(/[\s\-().]/g, "").replace(/^\+/, "");
  if (!/^\d+$/.test(digits)) return null;
  let rest: string | null = null;
  if (/^639\d{9}$/.test(digits)) rest = digits.slice(2);
  else if (/^09\d{9}$/.test(digits)) rest = digits.slice(1);
  else if (/^9\d{9}$/.test(digits)) rest = digits;
  return rest ? `63${rest}` : null;
}

/** "0917 ••• 4567": enough to recognise the number, not enough to learn it. */
export function maskPhone(phone: string | null | undefined): string {
  if (!phone || !/^639\d{9}$/.test(phone)) return "your phone";
  const local = `0${phone.slice(2)}`;
  return `${local.slice(0, 4)} ••• ${local.slice(-4)}`;
}

// Under 160 characters (one text), and never starting with "TEST" (Semaphore drops those).
const MESSAGE = "Your horyezon.dev sign-in code is {otp}. It works once, for 10 minutes. Don't share it.";

export type SmsSendResult = { ok: true; sentCode: string } | { ok: false; error: string };

/** Texts a code. Never throws; a failure is logged without the key or the code. */
export async function sendSmsCode(phone: string, code: string): Promise<SmsSendResult> {
  const apikey = env.semaphore.apiKey;
  if (!apikey) return { ok: false, error: "not-configured" };
  const body = new URLSearchParams({ apikey, number: phone, message: MESSAGE, code });
  if (env.semaphore.senderName) body.set("sendername", env.semaphore.senderName);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(`${env.semaphore.apiUrl}/otp`, { method: "POST", body, signal: controller.signal });
    const data = (await res.json().catch(() => null)) as unknown;
    const first = Array.isArray(data) ? (data[0] as Record<string, unknown> | undefined) : undefined;
    if (!res.ok || !first || first.status === "Failed") {
      console.error("[sms] Semaphore didn't accept the message", res.status, first?.status ?? "no message in the answer");
      return { ok: false, error: "rejected" };
    }
    // Their example gives the code as a number, so a leading 0 comes back missing.
    const sent = String(first.code ?? code).replace(/\D/g, "").padStart(6, "0");
    return { ok: true, sentCode: /^\d{6}$/.test(sent) ? sent : code };
  } catch (error) {
    console.error("[sms] couldn't reach Semaphore", error instanceof Error ? error.name : error);
    return { ok: false, error: "unreachable" };
  } finally {
    clearTimeout(timer);
  }
}
