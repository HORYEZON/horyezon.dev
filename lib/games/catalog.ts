/**
 * lib/games/catalog.ts — the Arcade's games: names, pitches and rules.
 *
 * Shown on /play and on each game's page. The games themselves live beside
 * this file: pipeline.ts, loghunt.ts, podpacker.ts, codesprint.ts (v0.6),
 * logoquiz.ts, pickstack.ts, inorder.ts (v0.11): puzzles, scoring and
 * verification; and server.ts (sessions and the leaderboard).
 */
export type GameId = "pipeline-fix" | "log-hunt" | "pod-packer" | "code-sprint" | "guess-logo" | "stack-sort" | "pick-stack" | "in-order";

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
  {
    id: "guess-logo",
    name: "Guess the Logo",
    tagline: "Ten logos from across the stack. Name each one before the clock runs out.",
    rules: [
      "Each round shows a tool's logo and four names. Pick the right one.",
      "Frontend, backend, database and DevOps, mixed.",
      "The logos lose their colour, then show only a part. Faster scores more.",
    ],
    theme: "The full stack",
    bestOn: "any",
  },
  {
    id: "stack-sort",
    name: "Where Does It Belong?",
    tagline: "Twelve tools, four places: frontend, backend, database or DevOps.",
    rules: [
      "Drag each logo to where it lives, or tap it and then tap the place.",
      "Three of the twelve belong in each place.",
      "Check when all are placed. Right answers and speed both count.",
    ],
    theme: "Architecture",
    bestOn: "any",
  },
  {
    id: "pick-stack",
    name: "Pick the Stack",
    tagline: "Five briefs, from a bank's ledger to a launch page. Choose the stack that fits.",
    rules: [
      "Read the brief and pick one of four stacks.",
      "Optional: say why, for plus points. The AI grades the reasoning.",
      "After each pick you'll see why each stack fits or doesn't.",
    ],
    theme: "System design",
    bestOn: "any",
  },
  {
    id: "in-order",
    name: "Put It in Order",
    tagline: "The SDLC, the DevOps loop, an incident, a deploy… shuffled. Put the steps back.",
    rules: [
      "Each round is a process with its steps shuffled.",
      "Drag a step into place, or tap two steps to swap them.",
      "Lock it in to see what was right. Four rounds; speed counts too.",
    ],
    theme: "Process",
    bestOn: "any",
  },
];

export function getGame(id: string): GameInfo | undefined {
  return GAMES.find((game) => game.id === id);
}
