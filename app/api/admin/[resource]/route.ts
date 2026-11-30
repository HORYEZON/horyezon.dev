/**
 * /api/admin/[resource] — list (GET) and create (POST) for any resource in
 * lib/admin/resources.ts. Documented in lib/admin/openapi.ts.
 *
 *   GET  /api/admin/projects            drafts included, Trash excluded
 *   GET  /api/admin/projects?trash=1    only what's in the Trash
 *   POST /api/admin/projects            create (validated by lib/admin/schema.ts)
 */
import { createRow, listRows } from "@/lib/admin/data";
import { afterWrite, resourceFrom } from "@/lib/admin/routes";
import { inputSchema } from "@/lib/admin/schema";
import { requireAdmin } from "@/lib/auth/require-admin";
import { HttpError, apiError, readJson } from "@/lib/http";

type Context = { params: Promise<{ resource: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    const denied = await requireAdmin(request);
    if (denied) return denied;
    const resource = resourceFrom((await params).resource);
    const trash = new URL(request.url).searchParams.get("trash") === "1";
    return Response.json(await listRows(resource, { trash }));
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request, { params }: Context) {
  try {
    const denied = await requireAdmin(request);
    if (denied) return denied;
    const resource = resourceFrom((await params).resource);
    if (!resource.creatable) throw new HttpError(405, `${resource.label} can't be added from the admin.`);
    const data = await readJson(request, inputSchema(resource));
    const row = await createRow(resource, data);
    afterWrite(resource);
    return Response.json({ row }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
