/**
 * /api/visitors — the footer's visitor count (lib/visitors.ts).
 *
 * GET:  the total, read-only, cached for a minute at the CDN.
 * POST: the footer calls it once per page view. A browser without the
 *       hz_seen cookie is counted (unless it's automated) and gets the
 *       cookie; every other call just reads the total. Same site only, and
 *       rate-limited per address.
 * Both answer { count }, or 404 when the count is switched off
 * (Settings → Features) and 503 without a database.
 */
import { cookies } from "next/headers";
import { getSiteSettings } from "@/lib/content";
import { apiError, clientIp, hashIp, isSameOrigin, jsonError } from "@/lib/http";
import { rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { SEEN_COOKIE, SEEN_MAX_AGE, countVisitor, isAutomated, readVisitors } from "@/lib/visitors";

export const dynamic = "force-dynamic";

async function switchedOff(): Promise<boolean> {
  return !(await getSiteSettings()).features.visitorCount;
}

export async function GET() {
  try {
    if (await switchedOff()) return jsonError(404, "The visitor count is switched off.");
    const count = await readVisitors();
    if (count === null) return jsonError(503, "No database: there's nothing to count in.");
    return Response.json({ count }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  try {
    if (!isSameOrigin(request)) return jsonError(403, "Visits are counted from this site only.");
    // A real browser needs this once per page; a few dozen a minute is a script.
    const limit = rateLimit(`visitors:${hashIp(clientIp(request))}`, 30, 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfterSec);
    if (await switchedOff()) return jsonError(404, "The visitor count is switched off.");

    const jar = await cookies();
    const seen = jar.get(SEEN_COOKIE)?.value === "1";
    if (seen || isAutomated(request.headers.get("user-agent"))) {
      const count = await readVisitors();
      if (count === null) return jsonError(503, "No database: there's nothing to count in.");
      return Response.json({ count, counted: false }, { headers: { "Cache-Control": "no-store" } });
    }
    const count = await countVisitor();
    jar.set(SEEN_COOKIE, "1", { path: "/", maxAge: SEEN_MAX_AGE, sameSite: "lax", secure: new URL(request.url).protocol === "https:", httpOnly: true });
    return Response.json({ count, counted: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
