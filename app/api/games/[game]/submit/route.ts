/**
 * POST /api/games/[game]/submit — finish a round and post the score.
 * Body: { sessionId, name, answer } (answer's shape depends on the game; see
 * lib/games/server.ts). The server verifies the answer, times it itself and
 * answers { score, rank, details }. Rate limit: 20 a minute per visitor.
 */
import { z } from "zod";
import { getGame } from "@/lib/games/catalog";
import { submitSession } from "@/lib/games/server";
import { HttpError, apiError, clientIp, hashIp, isSameOrigin, jsonError, readJson } from "@/lib/http";
import { rateLimit, tooManyRequests } from "@/lib/rate-limit";

const bodySchema = z.object({ sessionId: z.string().min(1), name: z.string().max(40), answer: z.unknown().optional() });

export async function POST(request: Request, { params }: { params: Promise<{ game: string }> }) {
  try {
    if (!isSameOrigin(request)) return jsonError(403, "Games can only be played on this site.");
    const game = getGame((await params).game);
    if (!game) throw new HttpError(404, "There's no such game.");
    const limit = rateLimit(`games:submit:${hashIp(clientIp(request))}`, 20, 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfterSec);
    const { sessionId, name, answer } = await readJson(request, bodySchema);
    return Response.json(await submitSession(game.id, sessionId, name, answer));
  } catch (error) {
    return apiError(error);
  }
}
