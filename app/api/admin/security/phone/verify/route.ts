/**
 * POST /api/admin/security/phone/verify (v1.12):
 *   { code }         confirms the number with the texted code
 *   { resend: true } texts a new one (the same limits as signing in's)
 *
 * Only the number the code went to is confirmed: a change since voids it.
 * A signed-in session only.
 */
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/require-admin-session";
import { requireDb } from "@/lib/db";
import { env } from "@/lib/env";
import { apiError, clientIp, jsonError, readJson } from "@/lib/http";
import { checkLoginCode } from "@/lib/login-codes";
import { ADMIN_SECURITY_ID, readAdminSecurity } from "@/lib/security/admin-security";
import { changeDetails, notifyPhoneChange } from "@/lib/security/notify";
import { isSmsConfigured, maskPhone } from "@/lib/sms";
import { textLoginCode } from "@/lib/sms-codes";

export const dynamic = "force-dynamic";

const bodySchema = z.union([
  z.object({ code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from the text.") }),
  z.object({ resend: z.literal(true) }),
]);

export async function POST(request: Request) {
  try {
    const denied = await requireAdminSession(request);
    if (denied) return denied;
    const email = env.auth.adminEmail;
    if (!email) return jsonError(401, "Admin sign-in isn't set up yet.");
    const body = await readJson(request, bodySchema);
    const row = await readAdminSecurity();
    if (!row?.phone) return jsonError(400, "Add a number first.");
    if (row.phoneVerifiedAt) return jsonError(400, "This number is already confirmed.");

    if ("resend" in body) {
      if (!isSmsConfigured()) return jsonError(503, "Text messages aren't set up yet.");
      const sent = await textLoginCode(email, row.phone, "sms-verify", clientIp(request));
      if (!sent.ok) return jsonError(sent.status, sent.error, sent.retryAfterSec ? { retryAfterSec: sent.retryAfterSec } : undefined);
      return Response.json({ ok: true, sent: true, expiresInMinutes: sent.expiresInMinutes });
    }

    const check = await checkLoginCode({ email }, "sms-verify", body.code);
    if (!check.ok) {
      return jsonError(
        400,
        check.reason === "bad-email-code"
          ? `That code isn't right — ${check.left} ${check.left === 1 ? "try" : "tries"} left.`
          : "That code has expired or was already used. Text a new one."
      );
    }
    const { count } = await requireDb().adminSecurity.updateMany({
      where: { id: ADMIN_SECURITY_ID, phone: row.phone, phoneVerifiedAt: null },
      data: { phoneVerifiedAt: new Date() },
    });
    if (count === 0) return jsonError(409, "The number changed. Text a new code.");

    void notifyPhoneChange(email, "confirmed", maskPhone(row.phone), changeDetails(request.headers));
    return Response.json({ ok: true, phoneHint: maskPhone(row.phone) });
  } catch (error) {
    return apiError(error);
  }
}
