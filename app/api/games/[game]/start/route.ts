/**
 * POST /api/games/[game]/start — begin a round.
 *
 * Answers { sessionId, seed } (Log Hunt: { sessionId, rounds }, its answer
 * key stays on the server). 503 without a database: the browser then plays
 * offline, with no leaderboard. Rate limit: 30 a minute per visitor.
 */
import { getGame } from "@/lib/games/catalog";
import { startSession } from "@/lib/games/server";
import { HttpError, apiError, clientIp, hashIp, isSameOrigin, jsonError } from "@/lib/http";
import { rateLimit, tooManyRequests } from "@/lib/rate-limit";

export async function POST(request: Request, { params }: { params: Promise<{ game: string }> }) {
  try {
    if (!isSameOrigin(request)) return jsonError(403, "Games can only be played on this site.");
    const game = getGame((await params).game);
    if (!game) throw new HttpError(404, "There's no such game.");
    const ipHash = hashIp(clientIp(request));
    const limit = rateLimit(`games:start:${ipHash}`, 30, 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfterSec);
    return Response.json(await startSession(game.id, ipHash));
  } catch (error) {
    return apiError(error);
  }
}
