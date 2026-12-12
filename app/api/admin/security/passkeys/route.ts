/**
 * GET /api/admin/security/passkeys — Admin → Security → Fingerprint & Face ID
 * (v1.12): the devices that sign in. `elsewhere` marks one added on another
 * address of the site (a preview, the vercel.app address): it signs in only
 * there. A signed-in session only.
 */
import { requireAdminSession } from "@/lib/auth/require-admin-session";
import { requireDb } from "@/lib/db";
import { apiError } from "@/lib/http";
import { PASSKEY_MAX, relyingParty } from "@/lib/passkeys";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const denied = await requireAdminSession(request);
    if (denied) return denied;
    const rp = relyingParty(request.headers);
    const rows = await requireDb().passkey.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, createdAt: true, lastUsedAt: true, backedUp: true, rpId: true },
    });
    return Response.json({ passkeys: rows.map(({ rpId, ...p }) => ({ ...p, elsewhere: rpId !== rp.rpID })), max: PASSKEY_MAX });
  } catch (error) {
    return apiError(error);
  }
}
