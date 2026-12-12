/**
 * app/api/auth/check-password/route.ts — POST { email, password } (v1.10;
 * since v1.12, kalamari.arts' Docs/Admin_SignInMethods_121226.md §4.1).
 *
 * Tells the login form what comes after the password: `secondStep` is null
 * when Admin → Security → Ways to sign in asks for nothing, otherwise the
 * layer, the other ways "Try another way" offers, whether recovery codes
 * work, and the masked email and phone they'd go to. Never issues a session:
 * auth.ts checks everything again on the real sign-in, so skipping this gains
 * nothing. Wrong passwords count against the same 5-per-15-minutes as the
 * sign-in itself.
 */
import { z } from "zod";
import { verifyPassword } from "@/lib/auth/password";
import { env, features } from "@/lib/env";
import { apiError, clientIp, hashIp, jsonError, readJson } from "@/lib/http";
import { maskEmail } from "@/lib/login-codes";
import { rateLimit, rateLimitReached } from "@/lib/rate-limit";
import { readAdminSecurity } from "@/lib/security/admin-security";
import { passkeyCount, sectionFor } from "@/lib/sign-in-policy-server";
import { maskPhone } from "@/lib/sms";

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

    // No database, or no row yet: nothing is set up, so the password alone.
    const row = features.database ? await readAdminSecurity() : null;
    const section = sectionFor(row, row ? await passkeyCount() : 0);
    if (section.layer === "none") return Response.json({ ok: true, secondStep: null });
    return Response.json({
      ok: true,
      secondStep: {
        ...section,
        emailHint: maskEmail(email),
        phoneHint: row?.phone && row.phoneVerifiedAt ? maskPhone(row.phone) : null,
      },
    });
  } catch (error) {
    return apiError(error);
  }
}
