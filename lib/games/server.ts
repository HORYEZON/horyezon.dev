/**
 * lib/games/server.ts — the Arcade's referee (server only).
 *
 * A game is a session: the server picks the seed and keeps any answer key
 * (GameSession), the browser plays, then submits its answer. The server
 * rebuilds the puzzle from the seed, checks the answer, measures the time
 * itself (start → submit), and only then writes a score. So a score on the
 * board is always a solved puzzle, timed by the server.
 * (The same shape as kalamari's mini games: server-issued, server-scored.)
 *
 * What a cheater can still do: solve with a script. For a portfolio arcade
 * that's an accepted limit; the admin can delete scores (Admin → Arcade scores).
 */
import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";
import { z } from "zod";
import { CACHE_TAGS, CACHE_VERSION } from "@/lib/cache-tags";
import { db, requireDb } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { MAX_HUMAN_WPM, scoreSprint, snippetFor } from "./codesprint";
import type { GameId, LeaderboardEntry } from "./catalog";
import { LOG_HUNT_ROUNDS, generateLogHunt, scoreLogHunt, type PublicLogRound } from "./loghunt";
import { cleanPlayerName, NAME_RULE } from "./names";
import { applyTurns, generatePipelineGame, isSolved, scorePipeline } from "./pipeline";
import { checkPlacement, generatePodGame, scorePodPacker } from "./podpacker";
import { newSeed } from "./random";

/** A session can be submitted for this long after it starts. */
const SESSION_TTL_MS = 30 * 60_000;

export type StartResponse = { sessionId: string; seed?: number; rounds?: PublicLogRound[] };

type LogHuntSecret = { answers: number[]; picks: number[] };

export async function startSession(game: GameId, ipHash: string): Promise<StartResponse> {
  const client = requireDb();
  const seed = newSeed();
  if (game === "log-hunt") {
    // The lines go out; the answers stay here.
    const { rounds, answers } = generateLogHunt(seed);
    const secret: LogHuntSecret = { answers, picks: [] };
    const session = await client.gameSession.create({ data: { game, seed, ipHash, secret } });
    // Only the file name and lines: the family would say what kind of anomaly to look for.
    return { sessionId: session.id, rounds: rounds.map(({ file, lines }) => ({ file, lines })) };
  }
  // The other games have nothing to hide: the puzzle IS the seed.
  const session = await client.gameSession.create({ data: { game, seed, ipHash } });
  return { sessionId: session.id, seed };
}

async function openSession(game: GameId, sessionId: string) {
  const session = await requireDb().gameSession.findUnique({ where: { id: sessionId } });
  if (!session || session.game !== game) throw new HttpError(404, "That game session doesn't exist.");
  if (session.finishedAt) throw new HttpError(409, "That game was already submitted.");
  if (Date.now() - session.startedAt.getTime() > SESSION_TTL_MS) throw new HttpError(410, "That game timed out. Start a new one.");
  return session;
}

/** Log Hunt: judge one pick, in order. -1 = the round's time ran out. */
export async function judgeLogHuntPick(sessionId: string, round: number, line: number) {
  const session = await openSession("log-hunt", sessionId);
  const secret = session.secret as LogHuntSecret;
  if (round !== secret.picks.length || round >= LOG_HUNT_ROUNDS) throw new HttpError(409, "That round was already answered.");
  secret.picks.push(line);
  await requireDb().gameSession.update({ where: { id: session.id }, data: { secret } });
  return { correct: line === secret.answers[round], answer: secret.answers[round] };
}

// What each game submits.
const answerSchemas = {
  "pipeline-fix": z.object({ turns: z.array(z.array(z.number().int().min(0).max(400)).max(64)).length(3) }),
  "pod-packer": z.object({ placements: z.array(z.record(z.string(), z.string())).length(3) }),
  "code-sprint": z.object({ typed: z.string().max(2000) }),
  "log-hunt": z.object({}),
} as const;

/** The fastest a person could plausibly finish, in seconds (anything faster is refused). */
const MIN_SECONDS: Record<GameId, number> = { "pipeline-fix": 4, "pod-packer": 6, "code-sprint": 3, "log-hunt": 5 };

export async function submitSession(game: GameId, sessionId: string, rawName: string, rawAnswer: unknown) {
  const name = cleanPlayerName(rawName);
  if (!name) throw new HttpError(400, `Choose another name: ${NAME_RULE}.`);
  const session = await openSession(game, sessionId);
  const seconds = (Date.now() - session.startedAt.getTime()) / 1000;
  if (seconds < MIN_SECONDS[game]) throw new HttpError(422, "That was faster than a person can play.");

  const parsed = answerSchemas[game].safeParse(rawAnswer ?? {});
  if (!parsed.success) throw new HttpError(400, "That answer isn't in the right shape.");

  let score: number;
  // Plain numbers and strings: stored as JSON beside the score.
  let details: Record<string, string | number>;
  switch (game) {
    case "pipeline-fix": {
      const { turns } = parsed.data as z.infer<(typeof answerSchemas)["pipeline-fix"]>;
      const boards = generatePipelineGame(session.seed);
      boards.forEach((board, i) => {
        if (!isSolved(board, applyTurns(board, turns[i]))) throw new HttpError(422, `Board ${i + 1} isn't solved.`);
      });
      score = scorePipeline(boards, turns, seconds);
      details = { seconds: Math.round(seconds) };
      break;
    }
    case "pod-packer": {
      const { placements } = parsed.data as z.infer<(typeof answerSchemas)["pod-packer"]>;
      generatePodGame(session.seed).forEach((level, i) => {
        const problem = checkPlacement(level, placements[i]);
        if (problem) throw new HttpError(422, `Level ${i + 1}: ${problem}.`);
      });
      score = scorePodPacker(3, seconds);
      details = { seconds: Math.round(seconds) };
      break;
    }
    case "code-sprint": {
      const { typed } = parsed.data as z.infer<(typeof answerSchemas)["code-sprint"]>;
      const snippet = snippetFor(session.seed);
      const result = scoreSprint(snippet.code, typed, seconds);
      if (!result.finished) throw new HttpError(422, "The snippet isn't finished.");
      if (result.wpm > MAX_HUMAN_WPM) throw new HttpError(422, "That was faster than a person can type.");
      score = result.score;
      details = { wpm: result.wpm, accuracy: Math.round(result.accuracy * 100), language: snippet.language };
      break;
    }
    case "log-hunt": {
      const secret = session.secret as LogHuntSecret;
      if (secret.picks.length < LOG_HUNT_ROUNDS) throw new HttpError(422, "Not every round was played.");
      const correct = secret.picks.filter((pick, i) => pick === secret.answers[i]).length;
      score = scoreLogHunt(correct, seconds);
      details = { correct, rounds: LOG_HUNT_ROUNDS, seconds: Math.round(seconds) };
      break;
    }
  }

  const client = requireDb();
  // Close the session first: a second submit of the same session finds nothing to close.
  const closed = await client.gameSession.updateMany({ where: { id: session.id, finishedAt: null }, data: { finishedAt: new Date() } });
  if (closed.count !== 1) throw new HttpError(409, "That game was already submitted.");

  await client.gameScore.create({ data: { game, name, score, details, sessionId: session.id, ipHash: session.ipHash } });
  const better = await client.gameScore.count({ where: { game, deletedAt: null, score: { gt: score } } });
  revalidateTag(CACHE_TAGS.leaderboard);
  return { score, rank: better + 1, details };
}

/** The top ten for a game (cached; every new score refreshes it). Empty without a database. */
export const getLeaderboard = unstable_cache(
  async (game: GameId): Promise<LeaderboardEntry[]> => {
    if (!db) return [];
    try {
      const rows = await db.gameScore.findMany({
        where: { game, deletedAt: null },
        orderBy: [{ score: "desc" }, { createdAt: "asc" }],
        take: 10,
        select: { name: true, score: true, createdAt: true },
      });
      return rows.map((row) => ({ name: row.name, score: row.score, createdAt: row.createdAt.toISOString() }));
    } catch (error) {
      console.error("[games] leaderboard failed", error);
      return [];
    }
  },
  ["leaderboard", CACHE_VERSION],
  { tags: [CACHE_TAGS.leaderboard], revalidate: 300 }
);
