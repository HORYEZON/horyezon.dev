/**
 * GET /api/games/[game]/leaderboard — the top ten. Cached; refreshed by every
 * new score. Empty without a database.
 */
import { getGame } from "@/lib/games/catalog";
import { getLeaderboard } from "@/lib/games/server";
import { HttpError, apiError } from "@/lib/http";

export async function GET(_request: Request, { params }: { params: Promise<{ game: string }> }) {
  try {
    const game = getGame((await params).game);
    if (!game) throw new HttpError(404, "There's no such game.");
    return Response.json({ entries: await getLeaderboard(game.id) });
  } catch (error) {
    return apiError(error);
  }
}
