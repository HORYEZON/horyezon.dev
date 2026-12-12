// lib/login-codes.ts
//
// One-time sign-in codes sent to the account (v1.10, kalamari.arts' Docs/Admin_LoginSecurity_120626.md
// §3.4): the login page's "Email me a code", in place of the authenticator
// code on the second step. Since v1.12 also texted codes (channel "sms" for
// signing in, "sms-verify" for confirming a new number), capped at
// SMS_DAILY_LIMIT a day between them, since each text costs.
//
// A code is 6 digits, good for 10 minutes and once. It's stored as an HMAC
// keyed with AUTH_SECRET (and the address, so a row copied to another account
// is useless), never as itself. Five wrong tries void it. Sending is limited to
// one a minute and five an hour per account, counted from the rows themselves,
// so the limit holds across every server instance — unlike lib/rate-limit.ts's
// in-memory windows, which are a speed bump per instance.
import crypto from "crypto";
import { requireDb } from "@/lib/db";
import { SMS_DAILY_LIMIT } from "@/lib/sms";

export const LOGIN_CODE_TTL_MINUTES = 10;
export const LOGIN_CODE_MAX_ATTEMPTS = 5;
export const LOGIN_CODE_RESEND_SECONDS = 60;
export const LOGIN_CODE_MAX_PER_HOUR = 5;
/** Rows older than this are deleted now and then, on a send. */
const LOGIN_CODE_KEEP_DAYS = 7;

export type LoginCodeChannel = "email" | "sms" | "sms-verify";
const SMS_CHANNELS: LoginCodeChannel[] = ["sms", "sms-verify"];

function key(): string {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return secret;
}

export function hashLoginCode(code: string, email: string): string {
  return crypto.createHmac("sha256", key()).update(`${email.trim().toLowerCase()}:${code}`).digest("hex");
}

function sameHex(a: string, b: string): boolean {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** "a•••@example.com": enough to recognise the address, not enough to learn it. */
export function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  if (!domain) return "•••";
  return `${name.slice(0, 1)}•••@${domain}`;
}

export type IssueResult =
  | { ok: true; id: string; code: string; expiresAt: Date }
  | { ok: false; reason: "too-soon"; retryAfterSec: number }
  | { ok: false; reason: "too-many" }
  /** Texts only: SMS_DAILY_LIMIT in the last 24 hours. */
  | { ok: false; reason: "too-many-today" };

/** A new code for the account (any older one stops working), within the sending limits. */
export async function issueLoginCode(
  user: { id: string | null; email: string },
  channel: LoginCodeChannel,
  ip: string | null,
  now = new Date()
): Promise<IssueResult> {
  const email = user.email.trim().toLowerCase();
  const recent = await requireDb().loginCode.findMany({
    where: { email, channel, createdAt: { gte: new Date(now.getTime() - 3_600_000) } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  if (recent.length >= LOGIN_CODE_MAX_PER_HOUR) return { ok: false, reason: "too-many" };
  if (SMS_CHANNELS.includes(channel)) {
    const today = await requireDb().loginCode.count({
      where: { email, channel: { in: SMS_CHANNELS }, createdAt: { gte: new Date(now.getTime() - 86_400_000) } },
    });
    if (today >= SMS_DAILY_LIMIT) return { ok: false, reason: "too-many-today" };
  }
  if (recent[0]) {
    const age = (now.getTime() - recent[0].createdAt.getTime()) / 1000;
    if (age < LOGIN_CODE_RESEND_SECONDS) {
      return { ok: false, reason: "too-soon", retryAfterSec: Math.ceil(LOGIN_CODE_RESEND_SECONDS - age) };
    }
  }

  const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
  const expiresAt = new Date(now.getTime() + LOGIN_CODE_TTL_MINUTES * 60_000);
  const [, row] = await requireDb().$transaction([
    requireDb().loginCode.updateMany({ where: { email, channel, consumedAt: null }, data: { consumedAt: now } }),
    requireDb().loginCode.create({
      data: { userId: user.id, email, channel, codeHash: hashLoginCode(code, email), expiresAt, ip },
      select: { id: true },
    }),
  ]);
  void requireDb().loginCode
    .deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - LOGIN_CODE_KEEP_DAYS * 86_400_000) } } })
    .catch(() => {});
  return { ok: true, id: row.id, code, expiresAt };
}

/**
 * The code that actually went out, when the sender says it isn't the one we
 * issued (lib/sms.ts: Semaphore reports the code it sent).
 */
export async function replaceIssuedCode(id: string, email: string, code: string): Promise<void> {
  await requireDb().loginCode.update({ where: { id }, data: { codeHash: hashLoginCode(code, email.trim().toLowerCase()) } });
}

export type CodeCheck =
  | { ok: true }
  | { ok: false; reason: "bad-email-code"; left: number }
  | { ok: false; reason: "email-code-expired" };

/**
 * Checks a code typed at sign-in against the newest live one. Using it is an
 * atomic "consume if not yet consumed", so two submissions of one code can't
 * both sign in.
 */
export async function checkLoginCode(
  user: { email: string },
  channel: LoginCodeChannel,
  code: string,
  now = new Date()
): Promise<CodeCheck> {
  const email = user.email.trim().toLowerCase();
  const row = await requireDb().loginCode.findFirst({
    where: { email, channel, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!row || row.expiresAt <= now) return { ok: false, reason: "email-code-expired" };

  const typed = code.trim();
  if (/^\d{6}$/.test(typed) && sameHex(hashLoginCode(typed, email), row.codeHash)) {
    const { count } = await requireDb().loginCode.updateMany({
      where: { id: row.id, consumedAt: null },
      data: { consumedAt: now },
    });
    return count === 1 ? { ok: true } : { ok: false, reason: "email-code-expired" };
  }

  const { attempts } = await requireDb().loginCode.update({
    where: { id: row.id },
    data: { attempts: { increment: 1 } },
    select: { attempts: true },
  });
  if (attempts >= LOGIN_CODE_MAX_ATTEMPTS) {
    await requireDb().loginCode.update({ where: { id: row.id }, data: { consumedAt: now } });
    return { ok: false, reason: "email-code-expired" };
  }
  return { ok: false, reason: "bad-email-code", left: LOGIN_CODE_MAX_ATTEMPTS - attempts };
}
