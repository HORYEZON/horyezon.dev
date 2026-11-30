/**
 * GET /api/health — is this site up, and is its database?
 *
 * For outside uptime monitors and scripts. Always 200 while the site runs:
 * "degraded" means the database is configured but unreachable, and the
 * public pages are serving their built-in content meanwhile. Reports the
 * running version and build, never a secret or an error's details.
 *
 * Rate-limited per hashed IP (it pings the database each time).
 */
import { clientIp, hashIp } from "@/lib/http";
import { rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { healthReport } from "@/lib/status/health";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limit = rateLimit(`health:${hashIp(clientIp(request))}`, 60, 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSec);
  return Response.json(await healthReport(), { headers: { "cache-control": "no-store" } });
}
