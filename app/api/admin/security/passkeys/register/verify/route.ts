/**
 * POST /api/admin/security/passkeys/register/verify { response, device } —
 * the browser's answer to the prompt …/register/options started (v1.12).
 * Checked against this browser's challenge; a good one is saved, named after
 * the device ("iPhone · iOS 18.5 · Safari"), and mailed to the admin.
 */
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import type { RegistrationResponseJSON } from "@simplewebauthn/server";
import { requireAdminSession } from "@/lib/auth/require-admin-session";
import { env } from "@/lib/env";
import { apiError, jsonError, readJson } from "@/lib/http";
import { parseDevice, sanitizeHints } from "@/lib/login-history/device";
import { deviceLabel } from "@/lib/login-history/format";
import { CHALLENGE_COOKIE, PASSKEY_MAX, readChallenge, relyingParty, savePasskey } from "@/lib/passkeys";
import { changeDetails, notifyPasskeyChange } from "@/lib/security/notify";
import { passkeyCount } from "@/lib/sign-in-policy-server";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  response: z.object({ id: z.string(), rawId: z.string(), type: z.string(), response: z.object({}).passthrough() }).passthrough(),
  device: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const denied = await requireAdminSession(request);
    if (denied) return denied;
    const body = await readJson(request, bodySchema);
    const claim = readChallenge(request.headers, "register");
    if (!claim) return jsonError(400, "That took too long. Start again.");
    if ((await passkeyCount()) >= PASSKEY_MAX) return jsonError(400, `There are already ${PASSKEY_MAX} devices. Remove one first.`);

    const rp = relyingParty(request.headers);
    const name = deviceLabel(parseDevice(request.headers.get("user-agent"), sanitizeHints(body.device)));
    let saved;
    try {
      saved = await savePasskey(body.response as unknown as RegistrationResponseJSON, claim.c, rp, name);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return jsonError(409, "This device is already added.");
      console.error("[passkeys] registration didn't verify", error instanceof Error ? error.message : error);
      saved = null;
    }
    if (!saved) return jsonError(400, "The device's answer didn't check out. Try again.");

    if (env.auth.adminEmail) void notifyPasskeyChange(env.auth.adminEmail, "added", saved.name, changeDetails(request.headers));
    const response = NextResponse.json({
      ok: true,
      passkey: { id: saved.id, name: saved.name, createdAt: saved.createdAt, lastUsedAt: null, backedUp: saved.backedUp, elsewhere: false },
    });
    response.cookies.delete(CHALLENGE_COOKIE); // used once
    return response;
  } catch (error) {
    return apiError(error);
  }
}
