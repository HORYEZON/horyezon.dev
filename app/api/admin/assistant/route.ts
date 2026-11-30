/**
 * GET /api/admin/assistant — Ask Ryan's connection, usage and conversations.
 *
 * Its settings live in the site settings ("assistant" section): read them
 * with GET /api/admin/settings, save them with PATCH.
 */
import { assistantOverview } from "@/lib/admin/assistant";
import { requireAdmin } from "@/lib/auth/require-admin";
import { apiError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const denied = await requireAdmin(request);
    if (denied) return denied;
    return Response.json(await assistantOverview());
  } catch (error) {
    return apiError(error);
  }
}
