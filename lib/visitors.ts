/**
 * lib/visitors.ts — the footer's visitor count (Settings → Features → Visitor
 * count), the way kalamari.arts counts: every browser once.
 *
 * The first visit from a browser counts it and leaves a cookie (hz_seen);
 * later visits only read the number. Clearing cookies or a private window
 * counts again (a fun number, not analytics). Crawlers, link previews,
 * uptime checkers and test tools (Lighthouse, headless browsers) aren't
 * counted, and the endpoint is rate-limited per address on top.
 *
 * The total is one row of Counter ("visitors"); the owner can set it in
 * Admin → Dashboard (for example to carry over a count from before).
 */
import { db, requireDb } from "@/lib/db";

export const VISITORS = "visitors";
/** Set on a browser's first counted visit. */
export const SEEN_COOKIE = "hz_seen";
/** Two years: about as long as a browser keeps a cookie anyway. */
export const SEEN_MAX_AGE = 60 * 60 * 24 * 730;

const NOT_A_PERSON = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|lighthouse|headless|pingdom|uptime|monitor|curl|wget|python|httpclient|axios|node-fetch|go-http|java\//i;

/** True for an automated visitor (or one that doesn't say what it is). */
export function isAutomated(userAgent: string | null): boolean {
  return !userAgent || NOT_A_PERSON.test(userAgent);
}

/** The total so far, or null without a database. */
export async function readVisitors(): Promise<number | null> {
  if (!db) return null;
  const row = await db.counter.findUnique({ where: { id: VISITORS } });
  return row?.value ?? 0;
}

/** Adds one visitor, and answers the new total. */
export async function countVisitor(): Promise<number> {
  const row = await requireDb().counter.upsert({
    where: { id: VISITORS },
    create: { id: VISITORS, value: 1 },
    update: { value: { increment: 1 } },
  });
  return row.value;
}

/** Sets the total (Admin → Dashboard). */
export async function setVisitors(value: number): Promise<number> {
  const row = await requireDb().counter.upsert({ where: { id: VISITORS }, create: { id: VISITORS, value }, update: { value } });
  return row.value;
}
