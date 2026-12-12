/**
 * /api/admin/security/pin — the personal PIN (v1.10, kalamari.arts' Docs/Admin_LoginSecurity_120626.md):
 *   POST   { pin, password } — set it, or change it
 *   DELETE { password }      — remove it
 *
 * Both need the password: a signed-in, unattended laptop mustn't be enough to
 * give the admin a new way in. Checked against lib/pin-rules.ts, kept only as
 * an scrypt hash, and every change is mailed. Since v1.12 removing it is
 * refused (409) while the PIN is the saved second layer (Admin → Security →
 * Ways to sign in).
 */
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/require-admin-session";
import { verifyPassword } from "@/lib/auth/password";
import { env } from "@/lib/env";
import { apiError, jsonError, readJson } from "@/lib/http";
import { requireDb } from "@/lib/db";
import { pinProblem } from "@/lib/pin-rules";
import { ADMIN_SECURITY_ID, ensureAdminSecurity, hashScrypt } from "@/lib/security/admin-security";
import { notifyPinChange } from "@/lib/security/notify";
import { layerBlocker } from "@/lib/sign-in-policy-server";

export const dynamic = "force-dynamic";

const setSchema = z.object({ pin: z.string().trim(), password: z.string().min(1, "Enter your password to confirm.") });
const removeSchema = z.object({ password: z.string().min(1, "Enter your password to confirm.") });

async function passwordWrong(password: string) {
  return !env.auth.adminPasswordHash || !(await verifyPassword(password, env.auth.adminPasswordHash));
}

export async function POST(request: Request) {
  try {
    const denied = await requireAdminSession(request);
    if (denied) return denied;
    const { pin, password } = await readJson(request, setSchema);
    const problem = pinProblem(pin);
    if (problem) return jsonError(400, problem);
    if (await passwordWrong(password)) return jsonError(403, "That password isn't right.");

    const before = await ensureAdminSecurity();
    const updated = await requireDb().adminSecurity.update({
      where: { id: ADMIN_SECURITY_ID },
      data: { pinHash: await hashScrypt(pin), pinSetAt: new Date(), pinFailedAttempts: 0, pinLockedUntil: null },
      select: { pinSetAt: true },
    });
    if (env.auth.adminEmail) void notifyPinChange(env.auth.adminEmail, before.pinHash ? "changed" : "set");
    return Response.json({ ok: true, pinSetAt: updated.pinSetAt });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const denied = await requireAdminSession(request);
    if (denied) return denied;
    const { password } = await readJson(request, removeSchema);
    if (await passwordWrong(password)) return jsonError(403, "That password isn't right.");
    const before = await ensureAdminSecurity();
    if (!before.pinHash) return Response.json({ ok: true });
    const blocker = layerBlocker(before, "pin");
    if (blocker) return jsonError(409, blocker);
    await requireDb().adminSecurity.update({
      where: { id: ADMIN_SECURITY_ID },
      data: { pinHash: null, pinSetAt: null, pinFailedAttempts: 0, pinLockedUntil: null },
    });
    if (env.auth.adminEmail) void notifyPinChange(env.auth.adminEmail, "removed");
    return Response.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
