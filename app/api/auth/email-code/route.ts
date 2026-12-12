/**
 * app/api/auth/email-code/route.ts — POST { email, password } (v1.10,
 * kalamari.arts' Docs/Admin_LoginSecurity_120626.md §3.4): the login form's "Email me a
 * code". Mails a 6-digit code that stands in for the authenticator code on
 * the second step; auth.ts checks it.
 *
 * The password comes along again and is checked again, so no one without it
 * can make the site mail the admin. Sending is limited to one a minute and
 * five an hour (lib/login-codes.ts, counted from the rows).
 */
import { z } from "zod";
import { verifyPassword } from "@/lib/auth/password";
import { env, features } from "@/lib/env";
import { apiError, clientIp, hashIp, jsonError, readJson } from "@/lib/http";
import { isMailConfigured } from "@/lib/mail";
import { issueLoginCode, LOGIN_CODE_TTL_MINUTES, maskEmail } from "@/lib/login-codes";
import { rateLimit, rateLimitReached } from "@/lib/rate-limit";
import { readAdminSecurity } from "@/lib/security/admin-security";
import { sendLoginCodeEmail } from "@/lib/security/notify";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ email: z.string().trim().min(1), password: z.string().min(1) });

export async function POST(request: Request) {
  try {
    if (!features.admin || !env.auth.adminPasswordHash || !features.database) return jsonError(400, "Email codes aren't available here.");
    const visitor = hashIp(clientIp(request));
    if (rateLimitReached(`login:${visitor}`, 5)) return jsonError(429, "Too many attempts. Wait 15 minutes, then try again.");

    const { email, password } = await readJson(request, bodySchema);
    if (email.toLowerCase() !== env.auth.adminEmail || !(await verifyPassword(password, env.auth.adminPasswordHash))) {
      rateLimit(`login:${visitor}`, 5, 15 * 60_000);
      return jsonError(401, "That email and password don't match.");
    }
    const security = await readAdminSecurity();
    if (!security?.totpEnabled) return jsonError(400, "This admin signs in with the password alone.");
    if (!isMailConfigured()) return jsonError(503, "Email isn't set up on this site, so a code can't be sent.");

    const issued = await issueLoginCode({ id: null, email: email.toLowerCase() }, "email", clientIp(request));
    if (!issued.ok) {
      return issued.reason === "too-soon"
        ? jsonError(429, `A code was just sent. You can ask for another in ${issued.retryAfterSec} s.`, { retryAfterSec: issued.retryAfterSec })
        : jsonError(429, "Five codes were sent in the last hour. Use your authenticator or a recovery code, or try again later.");
    }
    if (!(await sendLoginCodeEmail(email.toLowerCase(), issued.code, LOGIN_CODE_TTL_MINUTES))) {
      return jsonError(502, "The email couldn't be sent. Try again in a moment.");
    }
    return Response.json({ ok: true, sentTo: maskEmail(email), expiresInMinutes: LOGIN_CODE_TTL_MINUTES });
  } catch (error) {
    return apiError(error);
  }
}
