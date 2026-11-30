/**
 * lib/status/history.ts — recorded checks (the StatusCheck table).
 *
 * The cron (app/api/cron/status) records a row per target per run; the
 * status page reads them back as 30 days of uptime. Rows older than 90 days
 * are deleted by the same cron. Without a database there's no history, and
 * every function here returns nothing.
 *
 * The two summaries use SQL because they're about grouping: counting per
 * target and Manila day, and the newest row per target. Times are stored as
 * UTC without a zone (Prisma's DateTime), so the SQL converts explicitly
 * instead of trusting the session's time zone.
 */
import "server-only";
import { db } from "@/lib/db";
import type { CheckResult } from "./types";
import type { UptimeRow } from "./uptime";

export const HISTORY_DAYS = 90;

/** A Date as the UTC wall time Prisma stores, for comparing in SQL. */
const utcTimestamp = (date: Date) => date.toISOString().slice(0, 23).replace("T", " ");

export async function recordChecks(results: CheckResult[]): Promise<number> {
  if (!db || results.length === 0) return 0;
  const { count } = await db.statusCheck.createMany({
    data: results.map((r) => ({
      target: r.target,
      ok: r.ok,
      statusCode: r.statusCode,
      latencyMs: r.latencyMs,
      error: r.error,
      checkedAt: new Date(r.checkedAt),
    })),
  });
  return count;
}

export async function pruneChecks(now: Date = new Date(), days = HISTORY_DAYS): Promise<number> {
  if (!db) return 0;
  const { count } = await db.statusCheck.deleteMany({ where: { checkedAt: { lt: new Date(now.getTime() - days * 86_400_000) } } });
  return count;
}

/** Checks per target and Manila day since `since`. */
export async function uptimeRows(since: Date): Promise<UptimeRow[]> {
  if (!db) return [];
  return db.$queryRaw<UptimeRow[]>`
    SELECT target,
           to_char(("checkedAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Manila', 'YYYY-MM-DD') AS day,
           count(*)::int AS total,
           (count(*) FILTER (WHERE ok))::int AS up
    FROM "StatusCheck"
    WHERE "checkedAt" >= ${utcTimestamp(since)}::timestamp
    GROUP BY 1, 2`;
}

/** The newest recorded check of every target. */
export async function latestRecorded(): Promise<CheckResult[]> {
  if (!db) return [];
  const rows = await db.$queryRaw<Array<Omit<CheckResult, "url">>>`
    SELECT DISTINCT ON (target)
           target, ok, "statusCode", "latencyMs", error,
           to_char("checkedAt", 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "checkedAt"
    FROM "StatusCheck"
    ORDER BY target, "checkedAt" DESC`;
  return rows.map((row) => ({ ...row, url: null }));
}
