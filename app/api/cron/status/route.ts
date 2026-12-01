/**
 * GET /api/cron/status — the scheduled jobs.
 *
 * Run daily by Vercel Cron (vercel.json; the Hobby plan allows one run a
 * day) and every 30 minutes by GitHub Actions (.github/workflows/
 * status-check.yml). Guarded by `Authorization: Bearer <CRON_SECRET>`;
 * without the secret it refuses everything.
 *
 * The jobs (KStudio's cron pattern: each runs on its own, so one failing
 * doesn't stop the rest, and the answer reports each):
 *   - status:    check every product's URL and this site, and record the results;
 *   - history:   delete recorded checks older than 90 days;
 *   - assistant: delete Ask Ryan conversations older than their retention;
 *   - releases:  copy the products' new release notes into the ship log
 *                (lib/releases/sync.ts).
 * It answers 500 if any job failed, so a scheduler that watches status codes
 * (GitHub Actions) shows the run as failed.
 */
import { revalidateTag } from "next/cache";
import { pruneConversations } from "@/lib/assistant/transcripts";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { getSiteSettings } from "@/lib/content";
import { isCronAuthorized } from "@/lib/cron";
import { env } from "@/lib/env";
import { syncReleaseNotes } from "@/lib/releases/sync";
import { runChecks } from "@/lib/status";
import { pruneChecks, recordChecks } from "@/lib/status/history";

export const dynamic = "force-dynamic";
// Checks run in parallel, each capped at 5 seconds; this is the ceiling.
export const maxDuration = 60;

type JobResult = Record<string, unknown>;

const JOBS: Record<string, (now: Date) => Promise<JobResult>> = {
  async status() {
    const settings = await getSiteSettings();
    if (!settings.features.status) return { skipped: "The status page is switched off (Admin → Settings → Features)." };
    if (!env.statusChecks) return { skipped: "STATUS_CHECKS is off." };
    const results = await runChecks();
    const recorded = await recordChecks(results);
    return {
      checked: results.length,
      down: results.filter((r) => !r.ok).map((r) => ({ target: r.target, error: r.error })),
      recorded,
    };
  },
  async history(now) {
    return { deleted: await pruneChecks(now) };
  },
  async assistant(now) {
    const { assistant } = await getSiteSettings();
    return { deleted: await pruneConversations(assistant.retentionDays, now), retentionDays: assistant.retentionDays };
  },
  async releases() {
    const report = await syncReleaseNotes();
    // New or changed releases show on the site now, not in 5 minutes.
    if (report.changed) revalidateTag(CACHE_TAGS.content);
    const failed = report.projects.filter((project) => project.error);
    // One product being down is reported, not a failed run: the next run catches up.
    return { ...report, ...(failed.length ? { unreachable: failed.map((project) => project.project) } : {}) };
  },
};

export async function GET(request: Request) {
  if (!env.cronSecret) return Response.json({ error: "Set CRON_SECRET to run the scheduled jobs." }, { status: 503 });
  if (!isCronAuthorized(request.headers.get("authorization"), env.cronSecret)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const results: Record<string, JobResult> = {};
  for (const [name, job] of Object.entries(JOBS)) {
    try {
      results[name] = await job(now);
    } catch (error) {
      console.error(`[cron] ${name} failed`, error);
      results[name] = { error: error instanceof Error ? error.message.split("\n")[0] : String(error) };
    }
  }
  // The status page, home terminal and footer show the new results.
  revalidateTag(CACHE_TAGS.status);

  const failed = Object.values(results).some((result) => "error" in result);
  return Response.json({ ranAt: now.toISOString(), results }, { status: failed ? 500 : 200 });
}
