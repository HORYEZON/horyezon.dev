/**
 * /api/admin/[resource]/[id] — one row: read, update, delete.
 *
 *   GET    → the row (drafts and Trash included)
 *   PATCH  → update only the fields sent
 *   DELETE → move to the Trash; with ?permanent=1, delete for good
 *            (only a row already in the Trash)
 */
import { destroyRow, getRow, trashRow, updateRow } from "@/lib/admin/data";
import { afterWrite, resourceFrom } from "@/lib/admin/routes";
import { inputSchema } from "@/lib/admin/schema";
import { requireAdmin } from "@/lib/auth/require-admin";
import { HttpError, apiError, readJson } from "@/lib/http";

type Context = { params: Promise<{ resource: string; id: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    const denied = await requireAdmin(request);
    if (denied) return denied;
    const { resource: key, id } = await params;
    const resource = resourceFrom(key);
    const row = await getRow(resource, id);
    if (!row) throw new HttpError(404, `That ${resource.singular.toLowerCase()} doesn't exist.`);
    return Response.json({ row });
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request, { params }: Context) {
  try {
    const denied = await requireAdmin(request);
    if (denied) return denied;
    const { resource: key, id } = await params;
    const resource = resourceFrom(key);
    const data = await readJson(request, inputSchema(resource, { partial: true }));
    // Reading a message marks when it was read.
    if (resource.model === "message" && data.status === "READ") Object.assign(data, { readAt: new Date() });
    const row = await updateRow(resource, id, data);
    afterWrite(resource);
    return Response.json({ row });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    const denied = await requireAdmin(request);
    if (denied) return denied;
    const { resource: key, id } = await params;
    const resource = resourceFrom(key);
    if (new URL(request.url).searchParams.get("permanent") === "1") {
      await destroyRow(resource, id);
    } else {
      await trashRow(resource, id);
    }
    afterWrite(resource);
    return Response.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
