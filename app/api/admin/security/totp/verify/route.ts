/**
 * POST /api/admin/security/totp/verify { code } — finishes enrolment (v1.10):
 * a current code from the *pending* secret turns two-factor on with it, and
 * 10 new recovery codes come back, shown once (only their hashes are kept).
 * Since v1.11 the admin is emailed (turned on, or set up again on a new
 * authenticator, with when, where and the device): after a re-setup the old
 * authenticator's codes stop working.
 */
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/require-admin-session";
import { env } from "@/lib/env";
import { apiError, jsonError, readJson } from "@/lib/http";
import { requireDb } from "@/lib/db";
import { ADMIN_SECURITY_ID, readAdminSecurity } from "@/lib/security/admin-security";
import { generateRecoveryCodes, verifyTotpToken } from "@/lib/security/totp";
import { notifyTotpSetUp } from "@/lib/security/notify";
import { parseDevice } from "@/lib/login-history/device";
import { geoFromHeaders, ipFromHeaders } from "@/lib/login-history/geo";
import { deviceLabel, placeLabel, whenLabel } from "@/lib/login-history/format";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code.") });

export async function POST(request: Request) {
  try {
    const denied = await requireAdminSession(request);
    if (denied) return denied;
    const { code } = await readJson(request, bodySchema);
    const security = await readAdminSecurity();
    if (!security?.totpPendingSecret) return jsonError(400, "Start the setup first.");
    if (!(await verifyTotpToken(code, security.totpPendingSecret))) return jsonError(400, "That code didn't match. Try the newest one.");

    const { plaintext, hashed } = await generateRecoveryCodes();
    await requireDb().adminSecurity.update({
      where: { id: ADMIN_SECURITY_ID },
      data: { totpEnabled: true, totpSecret: security.totpPendingSecret, totpPendingSecret: null, totpRecoveryCodes: hashed },
    });
    if (env.auth.adminEmail) {
      void notifyTotpSetUp(env.auth.adminEmail, security.totpEnabled, {
        when: `${whenLabel(new Date().toISOString())} (PH time)`,
        place: placeLabel(geoFromHeaders(request.headers)),
        ip: ipFromHeaders(request.headers),
        device: deviceLabel(parseDevice(request.headers.get("user-agent"))),
      });
    }
    return Response.json({ ok: true, recoveryCodes: plaintext });
  } catch (error) {
    return apiError(error);
  }
}
