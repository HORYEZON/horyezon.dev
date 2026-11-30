/**
 * lib/games/catalog.ts — the Arcade's games: names, pitches and rules.
 *
 * Shown on /play and on each game's page. The games themselves live beside
 * this file: pipeline.ts, loghunt.ts, podpacker.ts, codesprint.ts (puzzles,
 * scoring, verification) and server.ts (sessions and the leaderboard).
 */
export type GameId = "pipeline-fix" | "log-hunt" | "pod-packer" | "code-sprint";

/** One line of a leaderboard. */
export type LeaderboardEntry = { name: string; score: number; createdAt: string };

export type GameInfo = {
  id: GameId;
  name: string;
  tagline: string;
  /** How to play, one step per line. */
  rules: string[];
  /** What it's quietly about. */
  theme: string;
  bestOn: "any" | "desktop";
};

export const GAMES: GameInfo[] = [
  {
    id: "pipeline-fix",
    name: "Pipeline Fix",
    tagline: "Rotate the pipes so a commit flows through build and test to prod.",
    rules: [
      "Tap a tile to turn it 90°.",
      "Connect commit to prod, passing through every stage.",
      "Three boards, each bigger. Fewer turns and less time score more.",
    ],
    theme: "CI/CD",
    bestOn: "any",
  },
  {
    id: "log-hunt",
    name: "Log Hunt",
    tagline: "A burst of logs, one anomaly. Find it before the pager does.",
    rules: [
      "Each round shows a screen of log lines. Exactly one is wrong.",
      "Tap it: a 5xx hiding in INFO, a latency spike, an OOMKill…",
      "Ten rounds, each a little faster. A wrong pick costs time.",
    ],
    theme: "Incident response",
    bestOn: "any",
  },
  {
    id: "pod-packer",
    name: "Pod Packer",
    tagline: "Schedule every pod onto a node without going over its CPU or memory.",
    rules: [
      "Pick a pod, then the node to run it on.",
      "A node can't go over its CPU or memory.",
      "Later levels add rules: replicas apart, GPU work on the GPU node.",
    ],
    theme: "Kubernetes scheduling",
    bestOn: "any",
  },
  {
    id: "code-sprint",
    name: "Code Sprint",
    tagline: "Type a real snippet, fast and clean. Scored on speed × accuracy².",
    rules: [
      "Type the snippet exactly, indentation included.",
      "Mistakes show in red. Fix them or keep going.",
      "Score = words per minute × accuracy². Clean beats fast.",
    ],
    theme: "Developer craft",
    bestOn: "desktop",
  },
];

export function getGame(id: string): GameInfo | undefined {
  return GAMES.find((game) => game.id === id);
}
