/**
 * /api/admin/security/phone — the phone for texted sign-in codes (v1.12,
 * kalamari.arts' Docs/Admin_SignInMethods_121226.md §6):
 *   POST   { phone, password } add or change it, and text a code to confirm
 *                              it (…/phone/verify)
 *   DELETE { password }        remove it
 *
 * Philippine mobile numbers only (Semaphore). The password again, like every
 * change to how the admin signs in. A confirmed number can't change or go
 * while "Text a code" is the second layer. Codes already texted to the old
 * number stop working. A signed-in session only.
 */
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/require-admin-session";
import { confirmPassword, securityChangeLimit } from "@/lib/auth/confirm-password";
import { requireDb } from "@/lib/db";
import { env } from "@/lib/env";
import { apiError, clientIp, jsonError, readJson } from "@/lib/http";
import { ADMIN_SECURITY_ID, ensureAdminSecurity } from "@/lib/security/admin-security";
import { changeDetails, notifyPhoneChange } from "@/lib/security/notify";
import { layerBlocker } from "@/lib/sign-in-policy-server";
import { isSmsConfigured, maskPhone, normalizePhPhone } from "@/lib/sms";
import { textLoginCode } from "@/lib/sms-codes";

export const dynamic = "force-dynamic";

const setSchema = z.object({ phone: z.string().max(40), password: z.string().optional() });
const removeSchema = z.object({ password: z.string().optional() });

/** Codes already texted to the old number stop working. */
async function voidTextedCodes(email: string) {
  await requireDb().loginCode.updateMany({
    where: { email, channel: { in: ["sms", "sms-verify"] }, consumedAt: null },
    data: { consumedAt: new Date() },
  });
}

export async function POST(request: Request) {
  try {
    const denied = (await requireAdminSession(request)) ?? securityChangeLimit();
    if (denied) return denied;
    const email = env.auth.adminEmail;
    if (!email) return jsonError(401, "Admin sign-in isn't set up yet.");
    if (!isSmsConfigured()) return jsonError(503, "Text messages aren't set up yet.");
    const body = await readJson(request, setSchema);
    const phone = normalizePhPhone(body.phone);
    if (!phone) return jsonError(400, "Enter a Philippine mobile number, like 0917 123 4567.");
    const wrong = await confirmPassword(body.password);
    if (wrong) return wrong;

    const row = await ensureAdminSecurity();
    const confirmedBefore = row.phone && row.phoneVerifiedAt ? row.phone : null;
    if (confirmedBefore === phone) return jsonError(400, "That's already your number.");
    if (confirmedBefore) {
      const blocker = layerBlocker(row, "sms");
      if (blocker) return jsonError(409, blocker);
    }

    await voidTextedCodes(email);
    await requireDb().adminSecurity.update({ where: { id: ADMIN_SECURITY_ID }, data: { phone, phoneVerifiedAt: null } });
    if (confirmedBefore) void notifyPhoneChange(email, "removed", maskPhone(confirmedBefore), changeDetails(request.headers));

    const sent = await textLoginCode(email, phone, "sms-verify", clientIp(request));
    // Saved but not sent: the card offers "Text the code again".
    if (!sent.ok) return Response.json({ ok: true, phoneHint: maskPhone(phone), sent: false, error: sent.error, retryAfterSec: sent.retryAfterSec });
    return Response.json({ ok: true, phoneHint: maskPhone(phone), sent: true, expiresInMinutes: sent.expiresInMinutes });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const denied = (await requireAdminSession(request)) ?? securityChangeLimit();
    if (denied) return denied;
    const wrong = await confirmPassword((await readJson(request, removeSchema)).password);
    if (wrong) return wrong;
    const row = await ensureAdminSecurity();
    if (!row.phone) return jsonError(404, "There's no phone number.");
    const blocker = layerBlocker(row, "sms");
    if (blocker) return jsonError(409, blocker);

    if (env.auth.adminEmail) await voidTextedCodes(env.auth.adminEmail);
    await requireDb().adminSecurity.update({ where: { id: ADMIN_SECURITY_ID }, data: { phone: null, phoneVerifiedAt: null } });
    if (row.phoneVerifiedAt && env.auth.adminEmail) void notifyPhoneChange(env.auth.adminEmail, "removed", maskPhone(row.phone), changeDetails(request.headers));
    return Response.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
