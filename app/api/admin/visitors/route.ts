/**
 * PUT /api/admin/visitors — sets the footer's visitor count (Admin →
 * Dashboard), e.g. to carry over a number from before. Body: { count }.
 */
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/require-admin";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { apiError, readJson } from "@/lib/http";
import { setVisitors } from "@/lib/visitors";

export const dynamic = "force-dynamic";

const schema = z.object({ count: z.coerce.number().int("A whole number.").min(0, "Zero or more.").max(1_000_000_000) });

export async function PUT(request: Request) {
  try {
    const denied = await requireAdmin(request);
    if (denied) return denied;
    const { count } = await readJson(request, schema);
    const saved = await setVisitors(count);
    revalidateTag(CACHE_TAGS.content);
    return Response.json({ count: saved });
  } catch (error) {
    return apiError(error);
  }
}
