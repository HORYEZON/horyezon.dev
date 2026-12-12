/**
 * auth.ts — admin sign-in (NextAuth v5, Credentials, JWT sessions).
 *
 * There is one account: the owner's, defined entirely by environment
 * variables (ADMIN_EMAIL + ADMIN_PASSWORD_HASH, plus AUTH_SECRET to sign the
 * session cookie). No user table, so it works before Neon is set up.
 *
 * Exports used elsewhere:
 *   auth()            the current session, in server components and routes
 *   signIn / signOut  the login page's and the admin header's actions
 *   handlers          app/api/auth/[...nextauth]/route.ts
 */
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "./auth.config";
import { verifyPassword } from "@/lib/auth/password";
import { env, features } from "@/lib/env";
import { clientIp, hashIp } from "@/lib/http";
import { rateLimit, rateLimitReached } from "@/lib/rate-limit";
import { requireDb } from "@/lib/db";
import { ADMIN_SECURITY_ID, readAdminSecurity } from "@/lib/security/admin-security";
import { consumeRecoveryCode, verifyTotpToken } from "@/lib/security/totp";
import { checkPinAtSignIn } from "@/lib/security/pin";
import { notifyPinSignIn } from "@/lib/security/notify";
import { checkLoginCode } from "@/lib/login-codes";
import { recordLoginEvent } from "@/lib/login-history/record";
import { parseDevice, sanitizeHints } from "@/lib/login-history/device";
import { geoFromHeaders, ipFromHeaders } from "@/lib/login-history/geo";
import { deviceLabel, placeLabel, whenLabel } from "@/lib/login-history/format";
import type { LoginFailReason, LoginMethod } from "@/lib/login-history/types";

/** Shown on the login page as "too many attempts" rather than "wrong password". */
class TooManyAttempts extends CredentialsSignin {
  code = "too_many_attempts";
}

/**
 * The second step's answers (v1.10, kalamari.arts' Docs/Admin_LoginSecurity_120626.md), read
 * by the login form from the code: "totp_required", "invalid_code",
 * "wrong_pin_3" (tries left), "pin_locked", "pin_not_set",
 * "wrong_email_code_4", "email_code_expired".
 */
class SecondStepError extends CredentialsSignin {
  constructor(code: string) {
    super();
    this.code = code;
  }
}

/** A credential as typed, or "" — also for the word "undefined" an unset form field can arrive as. */
const field = (value: unknown) => {
  const s = typeof value === "string" ? value.trim() : "";
  return s === "undefined" || s === "null" ? "" : s;
};

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  logger: {
    // A wrong password isn't a server error: one short line instead of
    // Auth.js's "[auth][error]" stack trace. Real errors still log in full.
    error(error) {
      // `type`, not `name`: class names are minified in production builds.
      if ((error as { type?: string }).type === "CredentialsSignin") console.warn("[auth] failed admin sign-in");
      else console.error(error);
    },
  },
  providers: [
    Credentials({
      // code, pin, emailCode and device: v1.10 (kalamari.arts' Docs/Admin_LoginSecurity_120626.md).
      credentials: {
        email: { type: "email" },
        password: { type: "password" },
        code: { type: "text" },
        pin: { type: "password" },
        emailCode: { type: "text" },
        device: { type: "text" },
      },
      async authorize(credentials, request) {
        if (!features.admin || !env.auth.adminPasswordHash) return null;

        // 5 wrong passwords per 15 minutes per visitor, on top of scrypt's own
        // cost. Since v1.10 only wrong ones count, so a right password followed
        // by two-factor tries (which have their own limit below) can't lock
        // the owner out of their own PIN.
        const visitor = hashIp(clientIp(request));
        if (rateLimitReached(`login:${visitor}`, 5)) throw new TooManyAttempts();

        const email = String(credentials?.email ?? "").trim().toLowerCase();
        const password = String(credentials?.password ?? "");
        const hints = sanitizeHints(credentials?.device);
        const record = (outcome: "succeeded" | "failed", method: LoginMethod, reason?: LoginFailReason, newDevice?: boolean) => {
          if (features.database) void recordLoginEvent({ headers: request.headers, email, outcome, method, reason, hints, newDevice });
        };
        // The password is checked even when the email is wrong, so a wrong
        // email and a wrong password take the same time to answer.
        const passwordOk = await verifyPassword(password, env.auth.adminPasswordHash);
        if (email !== env.auth.adminEmail || !passwordOk) {
          rateLimit(`login:${visitor}`, 5, 15 * 60_000);
          record("failed", "password", email === env.auth.adminEmail ? "bad-password" : "unknown-account");
          return null;
        }

        // Two-factor (v1.10): its settings live in the AdminSecurity row, so a
        // site without a database signs in with the password, as before.
        const security = features.database ? await readAdminSecurity() : null;
        let method: LoginMethod = "password";
        if (security?.totpEnabled) {
          if (!rateLimit(`second:${visitor}`, 15, 15 * 60_000).ok) throw new TooManyAttempts();
          const pin = field(credentials?.pin);
          const emailCode = field(credentials?.emailCode);
          const code = field(credentials?.code);
          if (pin) {
            const result = await checkPinAtSignIn(security, pin);
            if (!result.ok) {
              record("failed", "pin", result.reason === "pin-locked-now" ? "pin-locked" : result.reason);
              throw new SecondStepError(
                result.reason === "bad-pin" ? `wrong_pin_${result.left}` : result.reason === "pin-not-set" ? "pin_not_set" : "pin_locked"
              );
            }
            method = "pin";
          } else if (emailCode) {
            const result = await checkLoginCode({ email }, "email", emailCode);
            if (!result.ok) {
              record("failed", "email-code", result.reason);
              throw new SecondStepError(result.reason === "bad-email-code" ? `wrong_email_code_${result.left}` : "email_code_expired");
            }
            method = "email-code";
          } else {
            if (!code) throw new SecondStepError("totp_required");
            const totpOk = /^\d{6}$/.test(code) && security.totpSecret ? await verifyTotpToken(code, security.totpSecret) : false;
            method = "authenticator";
            if (!totpOk) {
              const remaining = await consumeRecoveryCode(code, security.totpRecoveryCodes);
              if (remaining === null) {
                record("failed", "authenticator", "bad-totp-code");
                throw new SecondStepError("invalid_code");
              }
              method = "recovery-code";
              await requireDb().adminSecurity.update({ where: { id: ADMIN_SECURITY_ID }, data: { totpRecoveryCodes: remaining } });
            }
          }
        }

        const userAgent = request.headers.get("user-agent");
        const newDevice = Boolean(security?.lastLoginUserAgent && security.lastLoginUserAgent !== userAgent);
        if (security) {
          await requireDb()
            .adminSecurity.update({
              where: { id: ADMIN_SECURITY_ID },
              data: { lastLoginAt: new Date(), lastLoginIp: ipFromHeaders(request.headers), lastLoginUserAgent: userAgent },
            })
            .catch((error) => console.error("[auth] couldn't record the sign-in", error));
        }
        record("succeeded", method, undefined, newDevice);

        // The PIN is the weakest way past the code step, so every use is mailed.
        if (method === "pin") {
          void notifyPinSignIn(email, {
            when: `${whenLabel(new Date().toISOString())} (PH time)`,
            place: placeLabel(geoFromHeaders(request.headers)),
            ip: ipFromHeaders(request.headers),
            device: deviceLabel(parseDevice(userAgent, hints)),
          });
        }

        return { id: "owner", email, name: "Owner" };
      },
    }),
  ],
});
