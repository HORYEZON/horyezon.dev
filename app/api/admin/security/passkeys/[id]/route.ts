/**
 * One Face ID / fingerprint device (v1.12):
 *   PATCH  { name }     rename it
 *   DELETE { password } remove it
 *
 * The last device can't go while Fingerprint / Face ID is the second layer
 * (Admin → Security → Ways to sign in), and one-tap goes off with it.
 * Removing one is mailed to the admin. A signed-in session only.
 */
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/require-admin-session";
import { confirmPassword, securityChangeLimit } from "@/lib/auth/confirm-password";
import { requireDb } from "@/lib/db";
import { env } from "@/lib/env";
import { apiError, jsonError, readJson } from "@/lib/http";
import { PASSKEY_NAME_MAX } from "@/lib/passkeys";
import { ADMIN_SECURITY_ID, readAdminSecurity } from "@/lib/security/admin-security";
import { changeDetails, notifyPasskeyChange } from "@/lib/security/notify";
import { layerBlocker, passkeyCount, policyOf } from "@/lib/sign-in-policy-server";

export const dynamic = "force-dynamic";

const nameRule = `Give it a name of 1 to ${PASSKEY_NAME_MAX} characters.`;
const renameSchema = z.object({ name: z.string().trim().min(1, nameRule).max(PASSKEY_NAME_MAX, nameRule) });
const removeSchema = z.object({ password: z.string().optional() });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const denied = await requireAdminSession(request);
    if (denied) return denied;
    const { name } = await readJson(request, renameSchema);
    const { id } = await params;
    const { count } = await requireDb().passkey.updateMany({ where: { id }, data: { name } });
    if (count === 0) return jsonError(404, "That device isn't added.");
    return Response.json({ ok: true, name });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const denied = (await requireAdminSession(request)) ?? securityChangeLimit();
    if (denied) return denied;
    const wrong = await confirmPassword((await readJson(request, removeSchema)).password);
    if (wrong) return wrong;

    const { id } = await params;
    const db = requireDb();
    const passkey = await db.passkey.findUnique({ where: { id }, select: { id: true, name: true } });
    if (!passkey) return jsonError(404, "That device isn't added.");

    // The last device: not while it's the layer; and one-tap goes with it.
    let oneTapTurnedOff = false;
    if ((await passkeyCount()) <= 1) {
      const row = await readAdminSecurity();
      const blocker = layerBlocker(row, "passkey");
      if (blocker) return jsonError(409, blocker);
      if (row?.signInPolicy != null && policyOf(row).password.oneTapPasskey) {
        const policy = policyOf(row);
        policy.password.oneTapPasskey = false;
        await db.adminSecurity.update({ where: { id: ADMIN_SECURITY_ID }, data: { signInPolicy: policy as unknown as Prisma.InputJsonValue } });
        oneTapTurnedOff = true;
      }
    }
    await db.passkey.delete({ where: { id: passkey.id } });

    const note = oneTapTurnedOff ? "It was the last one, so one-tap Face ID / fingerprint on the login page is now off." : undefined;
    if (env.auth.adminEmail) void notifyPasskeyChange(env.auth.adminEmail, "removed", passkey.name, changeDetails(request.headers), note);
    return Response.json({ ok: true, oneTapTurnedOff });
  } catch (error) {
    return apiError(error);
  }
}
