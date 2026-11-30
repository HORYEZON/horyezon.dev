/**
 * GET /api/openapi.json — the API's OpenAPI document, for Admin → API docs.
 * Admin only (ported from kalamari): the spec maps every admin endpoint, so
 * it isn't published to the world.
 */
import { adminPaths } from "@/lib/admin/openapi";
import { requireAdmin } from "@/lib/auth/require-admin";
import { buildOpenApiSpec } from "@/lib/openapi";

export async function GET(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  return Response.json(buildOpenApiSpec(adminPaths()), { headers: { "Cache-Control": "no-store" } });
}
