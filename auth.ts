/**
 * auth.ts — admin sign-in (NextAuth v5, Credentials, JWT sessions).
 *
 * There is one account: the owner's, defined entirely by environment
 * variables (ADMIN_EMAIL + ADMIN_PASSWORD_HASH, plus AUTH_SECRET to sign the
 * session cookie). No user table, so it works before Neon is set up.
 *
 * Two ways in (v1.12, kalamari.arts' Docs/Admin_SignInMethods_121226.md):
 *   credentials  the email and password, then the second layer Admin →
 *                Security → Ways to sign in asks for (or one of the other
 *                ways it allows); lib/second-layer.ts checks the answer.
 *   passkey      "Sign in with Face ID / fingerprint": one tap, no password
 *                and no layer (a passkey is two factors by itself), only
 *                while one-tap is switched on.
 *
 * Exports used elsewhere:
 *   auth()            the current session, in server components and routes
 *   signIn / signOut  the login page's and the admin header's actions
 *   handlers          app/api/auth/[...nextauth]/route.ts
 */
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import type { AdminSecurity } from "@prisma/client";
import { authConfig } from "./auth.config";
import { verifyPassword } from "@/lib/auth/password";
import { env, features } from "@/lib/env";
import { clientIp, hashIp } from "@/lib/http";
import { rateLimit, rateLimitReached } from "@/lib/rate-limit";
import { requireDb } from "@/lib/db";
import { ADMIN_SECURITY_ID, readAdminSecurity } from "@/lib/security/admin-security";
import { notifyPinSignIn } from "@/lib/security/notify";
import { checkSecondLayer } from "@/lib/second-layer";
import { passkeyCount, policyOf, sectionFor } from "@/lib/sign-in-policy-server";
import { verifyAssertion } from "@/lib/passkeys";
import { recordLoginEvent } from "@/lib/login-history/record";
import { parseDevice, sanitizeHints } from "@/lib/login-history/device";
import { geoFromHeaders, ipFromHeaders } from "@/lib/login-history/geo";
import { deviceLabel, placeLabel, whenLabel } from "@/lib/login-history/format";
import type { DeviceHints, LoginFailReason, LoginMethod } from "@/lib/login-history/types";

/** Shown on the login page as "too many attempts" rather than "wrong password". */
class TooManyAttempts extends CredentialsSignin {
  code = "too_many_attempts";
}

/**
 * The second step's answers, read by the login form from the code
 * (app/admin/(auth)/login/SecondStep.tsx): "totp_required" (no answer yet),
 * "invalid_code", "wrong_pin_3" (tries left), "pin_locked", "pin_not_set",
 * "wrong_email_code_4", "email_code_expired", and since v1.12
 * "wrong_sms_code_4", "sms_code_expired", "passkey_failed" and "method_off"
 * (a way that's switched off was tried).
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

/** Two-factor tries per visitor: 15 per 15 minutes, apart from the wrong-password count. */
function secondStepTry(visitor: string) {
  if (!rateLimit(`second:${visitor}`, 15, 15 * 60_000).ok) throw new TooManyAttempts();
}

/** The sign-in went through: the last sign-in, the history, the PIN notice. */
async function finishSignIn(request: Request, email: string, row: AdminSecurity | null, method: LoginMethod, hints: DeviceHints | null) {
  const userAgent = request.headers.get("user-agent");
  const newDevice = Boolean(row?.lastLoginUserAgent && row.lastLoginUserAgent !== userAgent);
  if (row) {
    await requireDb()
      .adminSecurity.update({
        where: { id: ADMIN_SECURITY_ID },
        data: { lastLoginAt: new Date(), lastLoginIp: ipFromHeaders(request.headers), lastLoginUserAgent: userAgent },
      })
      .catch((error) => console.error("[auth] couldn't record the sign-in", error));
  }
  if (features.database) void recordLoginEvent({ headers: request.headers, email, outcome: "succeeded", method, hints, newDevice });

  // The PIN is the weakest way in, so every use is mailed.
  if (method === "pin") {
    void notifyPinSignIn(email, {
      when: `${whenLabel(new Date().toISOString())} (PH time)`,
      place: placeLabel(geoFromHeaders(request.headers)),
      ip: ipFromHeaders(request.headers),
      device: deviceLabel(parseDevice(userAgent, hints)),
    });
  }
  return { id: "owner", email, name: "Owner" };
}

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
      // code, pin, emailCode and device: v1.10; passkey and smsCode: v1.12.
      credentials: {
        email: { type: "email" },
        password: { type: "password" },
        code: { type: "text" },
        pin: { type: "password" },
        emailCode: { type: "text" },
        passkey: { type: "text" },
        smsCode: { type: "text" },
        device: { type: "text" },
      },
      async authorize(credentials, request) {
        if (!features.admin || !env.auth.adminPasswordHash) return null;

        // 5 wrong passwords per 15 minutes per visitor, on top of scrypt's own
        // cost. Since v1.10 only wrong ones count, so a right password followed
        // by two-factor tries (which have their own limit) can't lock the
        // owner out of their own PIN.
        const visitor = hashIp(clientIp(request));
        if (rateLimitReached(`login:${visitor}`, 5)) throw new TooManyAttempts();

        const email = String(credentials?.email ?? "").trim().toLowerCase();
        const password = String(credentials?.password ?? "");
        const hints = sanitizeHints(credentials?.device);
        const failed = (method: LoginMethod, reason: LoginFailReason) => {
          if (features.database) void recordLoginEvent({ headers: request.headers, email, outcome: "failed", method, reason, hints });
        };
        // The password is checked even when the email is wrong, so a wrong
        // email and a wrong password take the same time to answer.
        const passwordOk = await verifyPassword(password, env.auth.adminPasswordHash);
        if (email !== env.auth.adminEmail || !passwordOk) {
          rateLimit(`login:${visitor}`, 5, 15 * 60_000);
          failed("password", email === env.auth.adminEmail ? "bad-password" : "unknown-account");
          return null;
        }

        // The second layer (v1.12): its settings live in the AdminSecurity
        // row, so a site without a database signs in with the password, as
        // before v1.10. An unreadable row throws: it never skips the layer.
        const row = features.database ? await readAdminSecurity() : null;
        const section = sectionFor(row, row ? await passkeyCount() : 0);
        if (section.layer === "none") return finishSignIn(request, email, row, "password", hints);

        const answer = {
          code: field(credentials?.code),
          pin: field(credentials?.pin),
          emailCode: field(credentials?.emailCode),
          passkey: field(credentials?.passkey),
          smsCode: field(credentials?.smsCode),
        };
        if (Object.values(answer).some(Boolean)) secondStepTry(visitor);
        const result = await checkSecondLayer(email, row, section, answer, request.headers);
        if (result.ok) return finishSignIn(request, email, row, result.method, hints);
        if (result.missing) throw new SecondStepError("totp_required");
        failed(result.method, result.reason);
        throw new SecondStepError(result.error);
      },
    }),
    Credentials({
      // "Sign in with Face ID / fingerprint" (v1.12): the device's answer to
      // a one-tap challenge from /api/auth/passkey/options.
      id: "passkey",
      name: "Face ID / fingerprint",
      credentials: { response: { type: "text" }, device: { type: "text" } },
      async authorize(credentials, request) {
        const email = env.auth.adminEmail;
        if (!features.admin || !features.database || !email) return null;
        const visitor = hashIp(clientIp(request));
        if (rateLimitReached(`login:${visitor}`, 5)) throw new TooManyAttempts();
        secondStepTry(visitor);

        const hints = sanitizeHints(credentials?.device);
        const failed = (reason: LoginFailReason) =>
          void recordLoginEvent({ headers: request.headers, email, outcome: "failed", method: "passkey", reason, hints });
        const row = await readAdminSecurity();
        if (!row || !policyOf(row).password.oneTapPasskey) {
          failed("method-off");
          throw new SecondStepError("method_off");
        }
        const result = await verifyAssertion(field(credentials?.response), request.headers, "one-tap");
        if (!result.ok) {
          failed(result.reason);
          throw new SecondStepError("passkey_failed");
        }
        return finishSignIn(request, email, row, "passkey", hints);
      },
    }),
  ],
});
