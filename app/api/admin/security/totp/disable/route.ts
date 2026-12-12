/**
 * POST /api/admin/security/totp/disable { password } — turns two-factor off
 * (v1.10). The password again: a signed-in, unattended laptop mustn't be
 * enough to strip the second factor. Mailed to the admin. Since v1.12 it's
 * refused (409) while the authenticator is the saved second layer (Admin →
 * Security → Ways to sign in): pick another one first.
 */
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/require-admin-session";
import { verifyPassword } from "@/lib/auth/password";
import { env } from "@/lib/env";
import { apiError, jsonError, readJson } from "@/lib/http";
import { requireDb } from "@/lib/db";
import { ADMIN_SECURITY_ID, ensureAdminSecurity } from "@/lib/security/admin-security";
import { layerBlocker } from "@/lib/sign-in-policy-server";
import { notifyTotpDisabled } from "@/lib/security/notify";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ password: z.string().min(1, "Enter your password to confirm.") });

export async function POST(request: Request) {
  try {
    const denied = await requireAdminSession(request);
    if (denied) return denied;
    const { password } = await readJson(request, bodySchema);
    if (!env.auth.adminPasswordHash || !(await verifyPassword(password, env.auth.adminPasswordHash))) {
      return jsonError(403, "That password isn't right.");
    }
    const blocker = layerBlocker(await ensureAdminSecurity(), "authenticator");
    if (blocker) return jsonError(409, blocker);
    await requireDb().adminSecurity.update({
      where: { id: ADMIN_SECURITY_ID },
      data: { totpEnabled: false, totpSecret: null, totpPendingSecret: null, totpRecoveryCodes: [] },
    });
    if (env.auth.adminEmail) void notifyTotpDisabled(env.auth.adminEmail);
    return Response.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
