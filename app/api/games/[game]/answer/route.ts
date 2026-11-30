/**
 * POST /api/games/[game]/answer — Log Hunt only: judge one pick.
 * Body: { sessionId, round, line } (line −1 = time ran out).
 * Answers { correct, answer }. Rounds must be answered in order, once each.
 */
import { z } from "zod";
import { judgeLogHuntPick } from "@/lib/games/server";
import { HttpError, apiError, clientIp, hashIp, isSameOrigin, jsonError, readJson } from "@/lib/http";
import { rateLimit, tooManyRequests } from "@/lib/rate-limit";

const bodySchema = z.object({ sessionId: z.string().min(1), round: z.number().int().min(0), line: z.number().int().min(-1).max(50) });

export async function POST(request: Request, { params }: { params: Promise<{ game: string }> }) {
  try {
    if (!isSameOrigin(request)) return jsonError(403, "Games can only be played on this site.");
    if ((await params).game !== "log-hunt") throw new HttpError(404, "Only Log Hunt is judged line by line.");
    const limit = rateLimit(`games:answer:${hashIp(clientIp(request))}`, 120, 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfterSec);
    const { sessionId, round, line } = await readJson(request, bodySchema);
    return Response.json(await judgeLogHuntPick(sessionId, round, line));
  } catch (error) {
    return apiError(error);
  }
}
