/**
 * lib/games/inorder.ts — Put It in Order: the steps of a process, shuffled.
 *
 * Four rounds a game, drawn from the processes an engineer lives by: the
 * SDLC, the DevOps loop, a CI/CD pipeline, incident response, a pull
 * request's life, shipping a container, a web request, a safe database
 * change, and a feature-flag rollout. Each step's place is scored, with a
 * bonus for a round that's all right.
 *
 * Shared by the browser and the server; the server rebuilds the shuffle
 * from the seed to score what was submitted.
 */
import { createRng, shuffle } from "./random";

export type Sequence = { id: string; title: string; steps: string[] };

export const IN_ORDER_ROUNDS = 4;

export const SEQUENCES: Sequence[] = [
  { id: "sdlc", title: "The software development life cycle", steps: ["Gather requirements", "Design", "Implement", "Test", "Deploy", "Maintain"] },
  { id: "devops", title: "The DevOps loop", steps: ["Plan", "Code", "Build", "Test", "Release", "Deploy", "Operate", "Monitor"] },
  {
    id: "cicd",
    title: "A CI/CD pipeline",
    steps: ["Lint", "Run unit tests", "Build the image", "Run integration tests", "Deploy to staging", "Run smoke tests", "Deploy to production"],
  },
  { id: "incident", title: "Responding to an incident", steps: ["Detect", "Triage", "Mitigate", "Resolve", "Write the postmortem", "Do the follow-up actions"] },
  { id: "pr", title: "A pull request's life", steps: ["Create a branch", "Commit", "Push", "Open the pull request", "Get it reviewed", "Merge", "Delete the branch"] },
  {
    id: "container",
    title: "Shipping a container",
    steps: ["Write the Dockerfile", "Build the image", "Tag it", "Push it to the registry", "Pull it on the server", "Run the container"],
  },
  {
    id: "request",
    title: "Opening a web page",
    steps: ["Look up the domain (DNS)", "Open a TCP connection", "TLS handshake", "Send the HTTP request", "The server handles it", "The browser renders the response"],
  },
  {
    id: "migration",
    title: "Renaming a column without downtime",
    steps: ["Add the new column", "Write to both columns", "Backfill the old rows", "Switch reads to the new column", "Stop writing the old column", "Drop the old column"],
  },
  {
    id: "flag",
    title: "Rolling out behind a feature flag",
    steps: ["Ship the code with the flag off", "Turn it on for the team", "Turn it on for 5% of users", "Watch the metrics", "Ramp up to 100%", "Remove the flag"],
  },
];

/** What the player sees: each round's title and its steps, shuffled (never already in order). */
export type InOrderRound = { id: string; title: string; steps: string[] };

export function generateInOrder(seed: number): InOrderRound[] {
  const rng = createRng(seed);
  return shuffle(rng, SEQUENCES)
    .slice(0, IN_ORDER_ROUNDS)
    .map((sequence) => {
      let steps = shuffle(rng, sequence.steps);
      // A shuffle that happens to come out right isn't a puzzle.
      while (steps.every((step, i) => step === sequence.steps[i])) steps = shuffle(rng, sequence.steps);
      return { id: sequence.id, title: sequence.title, steps };
    });
}

/**
 * Per round: 20 for each step in its right place, 100 more when all are; then
 * up to 300 for speed, in proportion to how many steps were right overall.
 */
export function scoreInOrder(rounds: InOrderRound[], orders: string[][], seconds: number): { placed: number; total: number; perfect: number; score: number } {
  let placed = 0;
  let total = 0;
  let perfect = 0;
  let points = 0;
  rounds.forEach((round, i) => {
    const right = SEQUENCES.find((sequence) => sequence.id === round.id)!.steps;
    const order = orders[i] ?? [];
    const correct = right.filter((step, position) => order[position] === step).length;
    placed += correct;
    total += right.length;
    points += correct * 20;
    if (correct === right.length) {
      perfect++;
      points += 100;
    }
  });
  const speed = Math.max(0, Math.round(300 - seconds * 2));
  return { placed, total, perfect, score: points + Math.round((speed * placed) / Math.max(1, total)) };
}

/** True when `order` holds exactly the round's steps (each once), in any order. */
export function isPermutation(round: InOrderRound, order: string[]): boolean {
  return order.length === round.steps.length && [...order].sort().join("\u0000") === [...round.steps].sort().join("\u0000");
}
