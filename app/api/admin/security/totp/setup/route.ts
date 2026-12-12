/**
 * POST /api/admin/security/totp/setup — starts two-factor enrolment (v1.10,
 * kalamari.arts' Docs/Admin_LoginSecurity_120626.md): a new secret, held as *pending*, and
 * its QR code. Two-factor isn't switched on, and a secret already in use isn't
 * touched, until a code from the new one checks out (…/verify) — so opening
 * this again on another phone never breaks the phone already set up.
 *
 * Since v1.11 it takes { password }, like …/disable: a signed-in session alone
 * (a phone left logged in) mustn't be able to set two-factor up on its own
 * authenticator.
 */
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/require-admin-session";
import { verifyPassword } from "@/lib/auth/password";
import { env } from "@/lib/env";
import { apiError, jsonError, readJson } from "@/lib/http";
import { requireDb } from "@/lib/db";
import { ADMIN_SECURITY_ID, ensureAdminSecurity } from "@/lib/security/admin-security";
import { generateTotpSecret, totpKeyUri, totpQrCodeDataUrl } from "@/lib/security/totp";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ password: z.string().min(1, "Enter your password to set up two-factor.") });

export async function POST(request: Request) {
  try {
    const denied = await requireAdminSession(request);
    if (denied) return denied;
    const { password } = await readJson(request, bodySchema);
    if (!env.auth.adminPasswordHash || !(await verifyPassword(password, env.auth.adminPasswordHash))) {
      return jsonError(403, "That password isn't right.");
    }
    await ensureAdminSecurity();
    const secret = generateTotpSecret();
    await requireDb().adminSecurity.update({ where: { id: ADMIN_SECURITY_ID }, data: { totpPendingSecret: secret } });
    const qrCodeDataUrl = await totpQrCodeDataUrl(totpKeyUri(env.auth.adminEmail ?? "admin", secret));
    return Response.json({ secret, qrCodeDataUrl });
  } catch (error) {
    return apiError(error);
  }
}
