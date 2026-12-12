/**
 * app/api/auth/check-password/route.ts — POST { email, password } (v1.10,
 * kalamari.arts' Docs/Admin_LoginSecurity_120626.md).
 *
 * Tells the login form whether to ask for a code, and which other ways past
 * it the admin has, before it signs in. Never issues a session: auth.ts checks
 * everything again on the real sign-in, so skipping this gains nothing. Wrong
 * passwords count against the same 5-per-15-minutes as the sign-in itself.
 */
import { z } from "zod";
import { verifyPassword } from "@/lib/auth/password";
import { env, features } from "@/lib/env";
import { apiError, clientIp, hashIp, jsonError, readJson } from "@/lib/http";
import { isMailConfigured } from "@/lib/mail";
import { maskEmail } from "@/lib/login-codes";
import { rateLimit, rateLimitReached } from "@/lib/rate-limit";
import { readAdminSecurity } from "@/lib/security/admin-security";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ email: z.string().trim().min(1), password: z.string().min(1) });

export async function POST(request: Request) {
  try {
    if (!features.admin || !env.auth.adminPasswordHash) return jsonError(401, "Admin sign-in isn't set up yet.");
    const visitor = hashIp(clientIp(request));
    if (rateLimitReached(`login:${visitor}`, 5)) return jsonError(429, "Too many attempts. Wait 15 minutes, then try again.");

    const { email, password } = await readJson(request, bodySchema);
    const passwordOk = await verifyPassword(password, env.auth.adminPasswordHash);
    if (email.toLowerCase() !== env.auth.adminEmail || !passwordOk) {
      rateLimit(`login:${visitor}`, 5, 15 * 60_000);
      return jsonError(401, "That email and password don't match.");
    }

    const security = features.database ? await readAdminSecurity() : null;
    if (!security?.totpEnabled) return Response.json({ ok: true, totpRequired: false });
    return Response.json({
      ok: true,
      totpRequired: true,
      pinAvailable: Boolean(security.pinHash),
      emailCodeAvailable: isMailConfigured(),
      emailHint: maskEmail(email),
    });
  } catch (error) {
    return apiError(error);
  }
}
