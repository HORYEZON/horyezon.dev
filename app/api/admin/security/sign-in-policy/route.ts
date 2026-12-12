/**
 * /api/admin/security/sign-in-policy — Admin → Security → Ways to sign in
 * (v1.12, kalamari.arts' Docs/Admin_SignInMethods_121226.md §3):
 *   GET                     the policy (saved, or the defaults) and what's set up
 *   PUT { policy, password } save it
 *
 * Saving needs the password, refuses a layer or another way that isn't set up
 * (lib/sign-in-policy.ts), and is mailed to the admin. A signed-in session
 * only, never the x-api-key (lib/auth/require-admin-session.ts).
 */
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/require-admin-session";
import { confirmPassword, securityChangeLimit } from "@/lib/auth/confirm-password";
import { requireDb } from "@/lib/db";
import { env } from "@/lib/env";
import { apiError, jsonError, readJson } from "@/lib/http";
import { ADMIN_SECURITY_ID, ensureAdminSecurity, readAdminSecurity } from "@/lib/security/admin-security";
import { changeDetails, notifySignInPolicyChange } from "@/lib/security/notify";
import { methodsSetUp, passkeyCount, policyOf } from "@/lib/sign-in-policy-server";
import { describeSignInPolicy, readSignInPolicy, signInPolicyProblem, signInPolicySchema } from "@/lib/sign-in-policy";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const denied = await requireAdminSession(request);
    if (denied) return denied;
    const row = await readAdminSecurity();
    return Response.json({ policy: policyOf(row), saved: row?.signInPolicy != null, ready: methodsSetUp(row, row ? await passkeyCount() : 0) });
  } catch (error) {
    return apiError(error);
  }
}

const bodySchema = z.object({ policy: signInPolicySchema, password: z.string().optional() });

export async function PUT(request: Request) {
  try {
    const denied = (await requireAdminSession(request)) ?? securityChangeLimit();
    if (denied) return denied;
    const body = await readJson(request, bodySchema);
    const wrong = await confirmPassword(body.password);
    if (wrong) return wrong;

    const row = await ensureAdminSecurity();
    const problem = signInPolicyProblem(body.policy, methodsSetUp(row, await passkeyCount()));
    if (problem) return jsonError(400, problem);

    const policy = readSignInPolicy(body.policy, row);
    await requireDb().adminSecurity.update({
      where: { id: ADMIN_SECURITY_ID },
      data: { signInPolicy: policy as unknown as Prisma.InputJsonValue },
    });
    if (env.auth.adminEmail) void notifySignInPolicyChange(env.auth.adminEmail, describeSignInPolicy(policy), changeDetails(request.headers));
    return Response.json({ ok: true, policy });
  } catch (error) {
    return apiError(error);
  }
}
