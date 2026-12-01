/**
 * lib/status/index.ts — what the status page, the home terminal and the
 * footer read: getStatus().
 *
 * Two sources:
 *   - live (only /status asks for it): every product's URL and this site,
 *     checked now, recorded in the history, then reused for 5 minutes;
 *   - recorded (everything else: the home terminal, the footer): the newest
 *     checks in the history, written by /status and the cron. A slow or
 *     unreachable product can make a live round take up to 5 seconds, and no
 *     page but /status should ever wait for that (found in v0.10: the first
 *     home page render after an admin save waited on it).
 * A build never checks live (it shouldn't reach out to production sites),
 * and neither does anything with STATUS_CHECKS "off". /status also gets 30
 * days of uptime from the history, when there's a database.
 *
 * The cron (app/api/cron/status) runs runChecks() directly, records the
 * results, and clears these caches.
 */
import "server-only";
import { unstable_cache } from "next/cache";
import { CACHE_TAGS, CACHE_VERSION } from "@/lib/cache-tags";
import { getProjects, getSiteSettings } from "@/lib/content";
import { env, features } from "@/lib/env";
import { checkUrl, statusTargets } from "./check";
import { selfCheck } from "./health";
import { latestRecorded, recordChecks, uptimeRows } from "./history";
import { SELF, type CheckResult, type StatusReport } from "./types";
import { UPTIME_DAYS, overallState, uptimeSeries } from "./uptime";

/** Seconds a round of checks (and the uptime summary) is reused. */
export const STATUS_TTL = 300;

/** Checks every target now: the products' URLs in parallel, and this site. */
export async function runChecks(): Promise<CheckResult[]> {
  const targets = statusTargets(await getProjects());
  return Promise.all([...targets.map((target) => checkUrl(target)), selfCheck()]);
}

// Admin edits (a new statusUrl) clear "content"; the cron clears "status".
// A live round is also recorded, so the pages that read the history stay fresh without the cron.
const liveChecks = unstable_cache(async () => {
  const results = await runChecks();
  await recordChecks(results).catch((error) => console.error("[status] couldn't record the checks", error));
  return results;
}, ["status-live", CACHE_VERSION], {
  revalidate: STATUS_TTL,
  tags: [CACHE_TAGS.status, CACHE_TAGS.content],
});
const recordedChecks = unstable_cache(latestRecorded, ["status-recorded", CACHE_VERSION], { revalidate: STATUS_TTL, tags: [CACHE_TAGS.status] });
const recentUptime = unstable_cache(() => uptimeRows(new Date(Date.now() - UPTIME_DAYS * 86_400_000)), ["status-uptime", CACHE_VERSION], {
  revalidate: STATUS_TTL,
  tags: [CACHE_TAGS.status],
});

/** True while `next build` prerenders pages. */
const building = () => process.env.NEXT_PHASE === "phase-production-build";

/**
 * The status of everything, or null when the status page is switched off.
 * `live`: check now (cached 5 minutes) — for /status only; everything else
 * reads the recorded checks and never waits on a product.
 */
export async function getStatus({ live = false }: { live?: boolean } = {}): Promise<StatusReport | null> {
  const [settings, projects] = await Promise.all([getSiteSettings(), getProjects()]);
  if (!settings.features.status) return null;

  live = live && env.statusChecks && !building();
  const targets = statusTargets(projects);
  const recorded = await recordedChecks();
  // Checked within the last 5 minutes already (the cron just ran, or another visit): no need to ask again.
  const fresh =
    recorded.length > 0 &&
    [...targets.map((t) => t.target), SELF].every((target) => recorded.some((r) => r.target === target && Date.now() - Date.parse(r.checkedAt) < STATUS_TTL * 1000));
  const [checked, rows] = await Promise.all([live && !fresh ? liveChecks() : Promise.resolve(recorded), live && features.database ? recentUptime() : Promise.resolve([])]);

  // Only what's still a target: recorded rows can outlive a project's URL.
  const urls = new Map(targets.map((t) => [t.target, t.url]));
  const results = checked
    .filter((r) => r.target === SELF || urls.has(r.target))
    .map((r) => ({ ...r, url: r.target === SELF ? null : (urls.get(r.target) ?? r.url) }));

  const today = new Date();
  const uptime = Object.fromEntries([...targets.map((t) => t.target), SELF].map((target) => [target, rows.length ? uptimeSeries(rows, target, today) : []]));
  return { source: results.length ? (live ? "live" : "recorded") : "none", results, uptime, overall: overallState(results) };
}

export { SELF } from "./types";
export type { CheckResult, StatusReport } from "./types";
