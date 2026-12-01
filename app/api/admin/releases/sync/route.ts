/**
 * POST /api/admin/releases/sync — Admin → Ship log → "Sync now".
 *
 * Runs the same sync as the daily job (lib/releases/sync.ts): copies each
 * product's new and changed release notes into the ship log. Answers the
 * report, per project, with 200 even when a product couldn't be reached
 * (that's a result to show, not an API error).
 */
import { revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth/require-admin";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { HttpError, apiError } from "@/lib/http";
import { syncReleaseNotes } from "@/lib/releases/sync";

export const dynamic = "force-dynamic";
// Each feed is capped at 10 seconds.
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const denied = await requireAdmin(request);
    if (denied) return denied;
    const report = await syncReleaseNotes();
    if (report.skipped) throw new HttpError(503, report.skipped);
    if (report.changed) revalidateTag(CACHE_TAGS.content);
    return Response.json(report);
  } catch (error) {
    return apiError(error);
  }
}
