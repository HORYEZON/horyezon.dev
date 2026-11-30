/**
 * GET /api/admin/system — health checks, which variables are set (names only)
 * and the running build. What Admin → System shows.
 */
import { systemReport } from "@/lib/admin/system";
import { requireAdmin } from "@/lib/auth/require-admin";
import { apiError } from "@/lib/http";

export async function GET(request: Request) {
  try {
    const denied = await requireAdmin(request);
    if (denied) return denied;
    return Response.json(await systemReport(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
