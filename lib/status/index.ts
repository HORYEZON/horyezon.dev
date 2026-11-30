/**
 * lib/status/index.ts — what the status page, the home terminal and the
 * footer read: getStatus().
 *
 * Two sources:
 *   - live: every product's URL and this site, checked now, then cached for
 *     5 minutes (so a busy page costs one round of checks per 5 minutes);
 *   - recorded: the newest checks the cron saved. Used while `next build`
 *     prerenders pages (a build shouldn't reach out to production sites) and
 *     when STATUS_CHECKS is "off".
 * Plus 30 days of uptime from the recorded checks, when there's a database.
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
import { latestRecorded, uptimeRows } from "./history";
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
const liveChecks = unstable_cache(runChecks, ["status-live", CACHE_VERSION], {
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

/** The status of everything, or null when the status page is switched off. */
export async function getStatus(): Promise<StatusReport | null> {
  const [settings, projects] = await Promise.all([getSiteSettings(), getProjects()]);
  if (!settings.features.status) return null;

  const live = env.statusChecks && !building();
  const [checked, rows] = await Promise.all([live ? liveChecks() : recordedChecks(), features.database ? recentUptime() : Promise.resolve([])]);

  // Only what's still a target: recorded rows can outlive a project's URL.
  const targets = statusTargets(projects);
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
