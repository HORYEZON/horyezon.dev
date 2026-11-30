/**
 * POST /api/admin/uploads — a signed URL to upload one file straight to R2.
 *
 * Body: { fileName, contentType, size, folder }. Answers with { uploadUrl,
 * publicUrl, contentType, cacheControl }. The browser then PUTs the file to
 * uploadUrl (lib/storage/browser.ts) and saves publicUrl.
 */
import { requireAdmin } from "@/lib/auth/require-admin";
import { apiError, readJson } from "@/lib/http";
import { createSignedUpload, uploadRequestSchema } from "@/lib/storage/server";

export async function POST(request: Request) {
  try {
    const denied = await requireAdmin(request);
    if (denied) return denied;
    const upload = await readJson(request, uploadRequestSchema);
    return Response.json(await createSignedUpload(upload));
  } catch (error) {
    return apiError(error);
  }
}
