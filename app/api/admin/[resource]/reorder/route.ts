/**
 * POST /api/admin/[resource]/reorder — save a new order.
 * Body: { "ids": ["…", "…"] }, in the order they should appear.
 */
import { z } from "zod";
import { reorderRows } from "@/lib/admin/data";
import { afterWrite, resourceFrom } from "@/lib/admin/routes";
import { requireAdmin } from "@/lib/auth/require-admin";
import { HttpError, apiError, readJson } from "@/lib/http";

type Context = { params: Promise<{ resource: string }> };

const bodySchema = z.object({ ids: z.array(z.string().min(1)).min(1).max(1000) });

export async function POST(request: Request, { params }: Context) {
  try {
    const denied = await requireAdmin(request);
    if (denied) return denied;
    const resource = resourceFrom((await params).resource);
    if (!resource.sortable) throw new HttpError(405, `${resource.label} are ordered automatically.`);
    const { ids } = await readJson(request, bodySchema);
    await reorderRows(resource, ids);
    afterWrite(resource);
    return Response.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
