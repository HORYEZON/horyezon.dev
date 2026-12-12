/**
 * POST /api/admin/security/passkeys/register/options { password } — starts
 * adding this device's Face ID / fingerprint (v1.12): the options for the
 * browser's prompt, and the 5-minute challenge cookie …/register/verify
 * checks. The password again, like every change to how the admin signs in.
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/require-admin-session";
import { confirmPassword, securityChangeLimit } from "@/lib/auth/confirm-password";
import { env } from "@/lib/env";
import { apiError, jsonError, readJson } from "@/lib/http";
import { challengeCookie, PASSKEY_MAX, registrationOptions, relyingParty } from "@/lib/passkeys";
import { passkeyCount } from "@/lib/sign-in-policy-server";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ password: z.string().optional() });

export async function POST(request: Request) {
  try {
    const denied = (await requireAdminSession(request)) ?? securityChangeLimit();
    if (denied) return denied;
    const wrong = await confirmPassword((await readJson(request, bodySchema)).password);
    if (wrong) return wrong;
    if ((await passkeyCount()) >= PASSKEY_MAX) return jsonError(400, `There are already ${PASSKEY_MAX} devices. Remove one first.`);

    const rp = relyingParty(request.headers);
    const options = await registrationOptions(env.auth.adminEmail ?? "admin", rp);
    const response = NextResponse.json({ options });
    const cookie = challengeCookie({ c: options.challenge, p: "register" }, rp);
    response.cookies.set(cookie.name, cookie.value, cookie.options);
    return response;
  } catch (error) {
    return apiError(error);
  }
}
