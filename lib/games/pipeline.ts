/**
 * lib/games/pipeline.ts — Pipeline Fix: rotate pipes until `commit` flows
 * through `build` and `test` into `prod`.
 *
 * A board is a grid of cells. Each cell's pipe is a 4-bit mask of the sides
 * it opens to: N=1, E=2, S=4, W=8. Turning a tile clockwise moves every
 * opening one side round (N→E→S→W→N).
 *
 * How a board is made (always solvable):
 *   1. a random path is walked from `commit` (left edge) to `prod` (right
 *      edge) through the grid;
 *   2. each cell on the path gets exactly the pipe that path needs; two of
 *      them become the `build` and `test` checkpoints;
 *   3. every other cell gets a random pipe;
 *   4. the path's pipes are turned to a WRONG orientation (the puzzle).
 *
 * Solved = water from `commit` reaches `prod` AND passes both checkpoints
 * (pipes only connect when both sides open toward each other).
 */
import { createRng, int, pick, shuffle, type Rng } from "./random";

export const N = 1;
export const E = 2;
export const S = 4;
export const W = 8;
const DIRS = [
  { bit: N, dx: 0, dy: -1, opposite: S },
  { bit: E, dx: 1, dy: 0, opposite: W },
  { bit: S, dx: 0, dy: 1, opposite: N },
  { bit: W, dx: -1, dy: 0, opposite: E },
] as const;

export type CellKind = "pipe" | "source" | "sink";

export type PipeCell = {
  kind: CellKind;
  /** The openings as the board starts (the puzzle). */
  mask: number;
  /** Source and sink can't be turned. */
  fixed: boolean;
  label: "commit" | "build" | "test" | "prod" | null;
};

export type PipeBoard = {
  width: number;
  height: number;
  cells: PipeCell[]; // row-major: index = y * width + x
  source: number;
  sink: number;
  checkpoints: [number, number];
  /** The fewest clockwise turns that solve it (for scoring extra turns). */
  minimalTurns: number;
};

/** The board sizes, round by round. */
export const PIPELINE_ROUNDS = [
  { width: 4, height: 4 },
  { width: 5, height: 5 },
  { width: 6, height: 6 },
] as const;

/** Turns a mask clockwise `times` quarter turns. */
export function rotateMask(mask: number, times: number): number {
  let m = mask;
  for (let i = 0; i < ((times % 4) + 4) % 4; i++) m = ((m << 1) | (m >> 3)) & 15;
  return m;
}

/**
 * A random walk from (0, startY) to (width−1, endY) without revisiting cells.
 * Depth-first with shuffled directions; a grid this small always has a way
 * through, so the walk always ends at `end`.
 */
function randomPath(rng: Rng, width: number, height: number): number[] {
  const start = int(rng, 0, height - 1) * width;
  const end = int(rng, 0, height - 1) * width + (width - 1);
  const seen = new Set<number>([start]);
  const path = [start];

  const walk = (cell: number): boolean => {
    if (cell === end) return true;
    const x = cell % width;
    const y = Math.floor(cell / width);
    for (const dir of shuffle(rng, DIRS)) {
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const next = ny * width + nx;
      if (seen.has(next)) continue;
      seen.add(next);
      path.push(next);
      if (walk(next)) return true;
      path.pop();
      seen.delete(next);
    }
    return false;
  };
  walk(start);
  return path;
}

function directionBetween(width: number, from: number, to: number): (typeof DIRS)[number] {
  const dx = (to % width) - (from % width);
  const dy = Math.floor(to / width) - Math.floor(from / width);
  return DIRS.find((d) => d.dx === dx && d.dy === dy)!;
}

/** The fewest clockwise turns from `mask` to `target` (straights have two answers). */
function turnsTo(mask: number, target: number): number {
  for (let k = 0; k < 4; k++) if (rotateMask(mask, k) === target) return k;
  return 0;
}

/**
 * Builds a board and returns, beside it, the turns that solve it. Only tests
 * use `solution`; the game itself never needs it (and players can't see it).
 */
export function buildPipelineBoard(seed: number, width: number, height: number): { board: PipeBoard; solution: number[] } {
  const rng = createRng(seed);
  let path = randomPath(rng, width, height);
  // Very short paths make dull boards; walk again a few times if needed.
  for (let tries = 0; path.length < width + 2 && tries < 8; tries++) path = randomPath(rng, width, height);

  const solved: number[] = new Array(width * height).fill(0);
  for (let i = 0; i < path.length; i++) {
    let mask = 0;
    if (i > 0) mask |= directionBetween(width, path[i], path[i - 1]).bit;
    if (i < path.length - 1) mask |= directionBetween(width, path[i], path[i + 1]).bit;
    solved[path[i]] = mask;
  }

  const source = path[0];
  const sink = path[path.length - 1];
  const interior = path.slice(1, -1);
  const checkpoints: [number, number] = [
    interior[Math.max(0, Math.floor(interior.length / 3) - 1)] ?? source,
    interior[Math.min(interior.length - 1, Math.floor((interior.length * 2) / 3))] ?? sink,
  ];

  const onPath = new Set(path);
  let minimalTurns = 0;
  const solution: number[] = new Array(width * height).fill(0);
  const cells: PipeCell[] = solved.map((mask, index) => {
    if (index === source) return { kind: "source", mask, fixed: true, label: "commit" };
    if (index === sink) return { kind: "sink", mask, fixed: true, label: "prod" };
    if (!onPath.has(index)) {
      // Filler: a random straight, corner or tee, randomly turned.
      const base = pick(rng, [N | S, N | S, N | E, N | E, N | E | S]);
      return { kind: "pipe", mask: rotateMask(base, int(rng, 0, 3)), fixed: false, label: null };
    }
    // A path pipe, turned to a wrong orientation.
    let scrambled = mask;
    while (scrambled === mask) scrambled = rotateMask(mask, int(rng, 1, 3));
    solution[index] = turnsTo(scrambled, mask);
    minimalTurns += solution[index];
    const label = index === checkpoints[0] ? "build" : index === checkpoints[1] ? "test" : null;
    return { kind: "pipe", mask: scrambled, fixed: false, label };
  });

  return { board: { width, height, cells, source, sink, checkpoints, minimalTurns }, solution };
}

export function generatePipelineBoard(seed: number, width: number, height: number): PipeBoard {
  return buildPipelineBoard(seed, width, height).board;
}

/** The three boards of one game, from one seed. */
export function generatePipelineGame(seed: number): PipeBoard[] {
  return PIPELINE_ROUNDS.map((size, round) => generatePipelineBoard(seed + round * 7919, size.width, size.height));
}

/** The masks after applying `turns` (clockwise quarter turns per cell). Fixed cells ignore turns. */
export function applyTurns(board: PipeBoard, turns: number[]): number[] {
  return board.cells.map((cell, i) => (cell.fixed ? cell.mask : rotateMask(cell.mask, turns[i] ?? 0)));
}

/** Every cell water reaches from the source with these masks. */
export function flowFrom(board: PipeBoard, masks: number[]): Set<number> {
  const reached = new Set<number>([board.source]);
  const queue = [board.source];
  while (queue.length) {
    const cell = queue.shift()!;
    const x = cell % board.width;
    const y = Math.floor(cell / board.width);
    for (const dir of DIRS) {
      if (!(masks[cell] & dir.bit)) continue;
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= board.width || ny >= board.height) continue;
      const next = ny * board.width + nx;
      if (reached.has(next) || !(masks[next] & dir.opposite)) continue;
      reached.add(next);
      queue.push(next);
    }
  }
  return reached;
}

export function isSolved(board: PipeBoard, masks: number[]): boolean {
  const reached = flowFrom(board, masks);
  return reached.has(board.sink) && reached.has(board.checkpoints[0]) && reached.has(board.checkpoints[1]);
}

/**
 * Score for a finished game: each board is worth 1000, minus 15 per turn
 * beyond the fewest possible; minus 4 per second overall. At least 100 a board.
 *
 * `turns` are the taps per cell as played (not reduced mod 4), so spinning a
 * tile all the way round costs turns. A client can only under-report down to
 * what the final board proves was needed, which is perfect play anyway.
 */
export function scorePipeline(boards: PipeBoard[], turns: number[][], seconds: number): number {
  let score = 0;
  boards.forEach((board, i) => {
    const used = (turns[i] ?? []).reduce((sum, t, cell) => sum + (board.cells[cell]?.fixed ? 0 : Math.max(0, Math.floor(t))), 0);
    score += 1000 - 15 * Math.max(0, used - board.minimalTurns);
  });
  return Math.max(100 * boards.length, Math.round(score - 4 * seconds));
}
