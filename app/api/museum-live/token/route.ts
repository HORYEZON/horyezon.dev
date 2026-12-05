/**
 * POST /api/museum-live/token — a visitor's ticket into the live Museum Room.
 *
 * Ported from kalamari.arts (app/api/museum-live/token/route.ts). Public: the
 * Museum Room calls it a moment after a visitor walks in with Multiplayer on.
 * It reads (or mints) the visitor's signed anonymous cookie (hz_player) and
 * answers with the live server's WebSocket address, a one-hour signed token
 * inside it. Nothing is stored. Documented in lib/openapi.ts.
 *
 * `{ enabled: false }` (not an error) while Multiplayer is off or the live
 * server isn't set up: the visitor's client then stops trying.
 */
import { apiError, clientIp, hashIp, isSameOrigin, jsonError } from "@/lib/http";
import { getPublicLiveConfig, liveServer, visitorSocketUrl } from "@/lib/museum/live/server";
import { rateLimit, tooManyRequests } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  try {
    if (!isSameOrigin(request)) return jsonError(403, "Tickets are only for the Museum Room on this site.");
    // A visitor asks once per connection; reconnects back off. 30 a minute is generous.
    const limit = rateLimit(`museum-live-token:${hashIp(clientIp(request))}`, 30, 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfterSec);

    const server = liveServer();
    const config = await getPublicLiveConfig();
    if (!server || !config.enabled) return Response.json({ enabled: false }, { headers: NO_STORE });

    const { url, expiresAt } = await visitorSocketUrl(server);
    return Response.json({ enabled: true, url, expiresAt }, { headers: NO_STORE });
  } catch (error) {
    return apiError(error);
  }
}
