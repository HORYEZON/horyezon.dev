/**
 * POST /api/admin/[resource]/[id]/restore — bring a row back from the Trash.
 */
import { restoreRow } from "@/lib/admin/data";
import { afterWrite, resourceFrom } from "@/lib/admin/routes";
import { requireAdmin } from "@/lib/auth/require-admin";
import { apiError } from "@/lib/http";

type Context = { params: Promise<{ resource: string; id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const denied = await requireAdmin(request);
    if (denied) return denied;
    const { resource: key, id } = await params;
    const resource = resourceFrom(key);
    const row = await restoreRow(resource, id);
    afterWrite(resource);
    return Response.json({ row });
  } catch (error) {
    return apiError(error);
  }
}
