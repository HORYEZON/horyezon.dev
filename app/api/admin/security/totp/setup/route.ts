/**
 * POST /api/admin/security/totp/setup — starts two-factor enrolment (v1.10,
 * kalamari.arts' Docs/Admin_LoginSecurity_120626.md): a new secret, held as *pending*, and
 * its QR code. Two-factor isn't switched on, and a secret already in use isn't
 * touched, until a code from the new one checks out (…/verify) — so opening
 * this again on another phone never breaks the phone already set up.
 */
import { requireAdminSession } from "@/lib/auth/require-admin-session";
import { env } from "@/lib/env";
import { apiError } from "@/lib/http";
import { requireDb } from "@/lib/db";
import { ADMIN_SECURITY_ID, ensureAdminSecurity } from "@/lib/security/admin-security";
import { generateTotpSecret, totpKeyUri, totpQrCodeDataUrl } from "@/lib/security/totp";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const denied = await requireAdminSession(request);
    if (denied) return denied;
    await ensureAdminSecurity();
    const secret = generateTotpSecret();
    await requireDb().adminSecurity.update({ where: { id: ADMIN_SECURITY_ID }, data: { totpPendingSecret: secret } });
    const qrCodeDataUrl = await totpQrCodeDataUrl(totpKeyUri(env.auth.adminEmail ?? "admin", secret));
    return Response.json({ secret, qrCodeDataUrl });
  } catch (error) {
    return apiError(error);
  }
}
