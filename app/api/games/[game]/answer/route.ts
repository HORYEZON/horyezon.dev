/**
 * POST /api/games/[game]/answer — judge one pick, for the games played pick
 * by pick: Log Hunt (the odd line) and Guess the Logo (the right name).
 * Body: { sessionId, round, line } (line = the pick's index; −1 = time ran out).
 * Answers { correct, answer }. Rounds must be answered in order, once each.
 */
import { z } from "zod";
import { getGame } from "@/lib/games/catalog";
import { judgePick } from "@/lib/games/server";
import { HttpError, apiError, clientIp, hashIp, isSameOrigin, jsonError, readJson } from "@/lib/http";
import { rateLimit, tooManyRequests } from "@/lib/rate-limit";

const bodySchema = z.object({ sessionId: z.string().min(1), round: z.number().int().min(0), line: z.number().int().min(-1).max(50) });

export async function POST(request: Request, { params }: { params: Promise<{ game: string }> }) {
  try {
    if (!isSameOrigin(request)) return jsonError(403, "Games can only be played on this site.");
    const game = getGame((await params).game);
    if (!game) throw new HttpError(404, "There's no such game.");
    const limit = rateLimit(`games:answer:${hashIp(clientIp(request))}`, 120, 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfterSec);
    const { sessionId, round, line } = await readJson(request, bodySchema);
    return Response.json(await judgePick(game.id, sessionId, round, line));
  } catch (error) {
    return apiError(error);
  }
}
