// lib/sms-codes.ts
//
// Texting a one-time code (v1.12, ported from kalamari.arts' v7.20): issue it
// within the limits (one a minute, five an hour, SMS_DAILY_LIMIT a day),
// text it through Semaphore, and keep the hash of the code that actually went
// out. Used by the login page's "Text a code" (channel "sms") and by
// confirming a new number in Admin → Security (channel "sms-verify").
import { requireDb } from "@/lib/db";
import { issueLoginCode, LOGIN_CODE_TTL_MINUTES, replaceIssuedCode, type LoginCodeChannel } from "@/lib/login-codes";
import { maskPhone, sendSmsCode, SMS_DAILY_LIMIT } from "@/lib/sms";

export type TextCodeResult =
  | { ok: true; sentTo: string; expiresInMinutes: number }
  | { ok: false; status: number; error: string; retryAfterSec?: number };

export async function textLoginCode(
  email: string,
  phone: string,
  channel: Extract<LoginCodeChannel, "sms" | "sms-verify">,
  ip: string | null
): Promise<TextCodeResult> {
  const issued = await issueLoginCode({ id: null, email }, channel, ip);
  if (!issued.ok) {
    if (issued.reason === "too-soon") {
      return {
        ok: false,
        status: 429,
        error: `A code was just sent. You can ask for another in ${issued.retryAfterSec} s.`,
        retryAfterSec: issued.retryAfterSec,
      };
    }
    return {
      ok: false,
      status: 429,
      error:
        issued.reason === "too-many-today"
          ? `That's ${SMS_DAILY_LIMIT} texts today, the most a day. Try another way, or try again tomorrow.`
          : "Five codes were texted in the last hour. Try another way, or try again later.",
    };
  }
  const sent = await sendSmsCode(phone, issued.code);
  if (!sent.ok) {
    // Never delivered: don't leave it waiting to be guessed.
    await requireDb()
      .loginCode.update({ where: { id: issued.id }, data: { consumedAt: new Date() } })
      .catch(() => {});
    return { ok: false, status: 502, error: "The text couldn't be sent. Try again in a moment, or try another way." };
  }
  if (sent.sentCode !== issued.code) await replaceIssuedCode(issued.id, email, sent.sentCode);
  return { ok: true, sentTo: maskPhone(phone), expiresInMinutes: LOGIN_CODE_TTL_MINUTES };
}
