/**
 * The Arcade's promises, checked over many seeds:
 *   - every puzzle is solvable, and starts unsolved;
 *   - every verifier accepts a real answer and rejects a wrong one;
 *   - every Log Hunt round has exactly one odd line, and it's the answer.
 */
import { describe, expect, it } from "vitest";
import { MAX_HUMAN_WPM, SNIPPETS, scoreSprint, snippetFor } from "./codesprint";
import { LINES_PER_ROUND, LOG_HUNT_ROUNDS, generateLogHunt, scoreLogHunt } from "./loghunt";
import { PIPELINE_ROUNDS, applyTurns, buildPipelineBoard, generatePipelineGame, isSolved, rotateMask, scorePipeline } from "./pipeline";
import { canPlace, checkPlacement, generatePodLevel, scorePodPacker } from "./podpacker";
import { cleanPlayerName } from "./names";
import { createRng } from "./random";

const SEEDS = Array.from({ length: 60 }, (_, i) => 1000 + i * 7);

describe("random", () => {
  it("the same seed gives the same numbers", () => {
    const a = createRng(42);
    const b = createRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

describe("Pipeline Fix", () => {
  it("turns a mask clockwise", () => {
    expect(rotateMask(1, 1)).toBe(2); // N → E
    expect(rotateMask(8, 1)).toBe(1); // W → N
    expect(rotateMask(5, 2)).toBe(5); // a straight half-turned is the same pipe
  });

  it("every board is solvable, starts unsolved, and minimalTurns matches", () => {
    for (const seed of SEEDS) {
      for (const { width, height } of PIPELINE_ROUNDS) {
        const { board, solution } = buildPipelineBoard(seed, width, height);
        expect(isSolved(board, applyTurns(board, []))).toBe(false);
        expect(isSolved(board, applyTurns(board, solution))).toBe(true);
        expect(solution.reduce((a, b) => a + b, 0)).toBe(board.minimalTurns);
        expect(board.checkpoints[0]).not.toBe(board.checkpoints[1]);
      }
    }
  });

  it("the same seed builds the same game in the browser and on the server", () => {
    expect(generatePipelineGame(7)).toEqual(generatePipelineGame(7));
  });

  it("scores perfect play highest and extra turns lower", () => {
    const boards = generatePipelineGame(99);
    const solutions = PIPELINE_ROUNDS.map(({ width, height }, i) => buildPipelineBoard(99 + i * 7919, width, height).solution);
    const perfect = scorePipeline(boards, solutions, 30);
    const sloppy = scorePipeline(boards, solutions.map((turns) => turns.map((t) => t + 4)), 30); // full spins
    expect(perfect).toBe(3000 - 120);
    expect(sloppy).toBeLessThan(perfect);
  });
});

describe("Log Hunt", () => {
  const status = (m: string) => Number(/ (\d{3}) \d+ms/.exec(m)?.[1]);
  const ms = (m: string) => Number(/ (\d+)ms/.exec(m)?.[1]);
  const toMs = (t: string) => {
    const [h, m, s] = t.split(":");
    return (Number(h) * 3600 + Number(m) * 60 + Number(s)) * 1000;
  };

  /** Indexes of the odd lines, judged the way a player would. */
  function oddLines(family: string, lines: Array<{ time: string; message: string }>): number[] {
    const odd = (test: (m: string, i: number) => boolean) => lines.flatMap((l, i) => (test(l.message, i) ? [i] : []));
    switch (family) {
      case "http-status":
        return odd((m) => status(m) >= 500);
      case "http-latency":
        return odd((m) => ms(m) >= 1000);
      case "k8s-events":
        return odd((m) => m.includes("OOMKilled"));
      case "rollout":
        return odd((m) => {
          const [, a, b] = /(\d+)\/(\d+)/.exec(m)!;
          return a !== b;
        });
      case "disk":
        return odd((m) => Number(/(\d+)% used/.exec(m)?.[1]) >= 90);
      case "cache":
        return odd((m) => Number(/hit ratio 0\.(\d+)/.exec(m)?.[1]) < 50);
      case "tls":
        return odd((m) => Number(/expires in (\d+)d/.exec(m)?.[1]) <= 7);
      case "clock-skew":
        return odd((_, i) => i > 0 && toMs(lines[i].time) < toMs(lines[i - 1].time));
      default:
        throw new Error(`unknown family ${family}`);
    }
  }

  it("each round has exactly one odd line, and it's the answer", () => {
    for (const seed of SEEDS) {
      const { rounds, answers } = generateLogHunt(seed);
      expect(rounds).toHaveLength(LOG_HUNT_ROUNDS);
      rounds.forEach((round, i) => {
        expect(round.lines).toHaveLength(LINES_PER_ROUND);
        expect(oddLines(round.family, round.lines)).toEqual([answers[i]]);
      });
    }
  });

  it("scores right answers and speed", () => {
    expect(scoreLogHunt(10, 60)).toBe(1000 + 320);
    expect(scoreLogHunt(0, 10)).toBe(0);
  });
});

describe("Pod Packer", () => {
  it("every level is solvable by the packing it was cut from", () => {
    for (const seed of SEEDS) {
      for (const level of [1, 2, 3] as const) {
        const { level: puzzle, solution } = generatePodLevel(seed, level);
        expect(checkPlacement(puzzle, solution)).toBeNull();
      }
    }
  });

  it("rejects unplaced pods, overfull nodes, and rule breaks", () => {
    const { level, solution } = generatePodLevel(5, 3);
    const [first] = level.pods;
    expect(checkPlacement(level, { ...solution, [first.id]: "" })).toMatch(/isn't scheduled/);

    const everythingOnOne = Object.fromEntries(level.pods.map((p) => [p.id, level.nodes[0].id]));
    expect(checkPlacement(level, everythingOnOne)).not.toBeNull();

    const gpuPod = level.pods.find((p) => p.gpu)!;
    const cpuNode = level.nodes.find((n) => !n.gpu)!;
    expect(checkPlacement(level, { ...solution, [gpuPod.id]: cpuNode.id })).not.toBeNull();

    const { level: two, solution: twoSolution } = generatePodLevel(11, 2);
    const replicas = two.pods.filter((p) => p.app === "api");
    expect(replicas.length).toBeGreaterThan(1);
    const together = { ...twoSolution, [replicas[1].id]: twoSolution[replicas[0].id] };
    expect(checkPlacement(two, together)).not.toBeNull();
  });

  it("canPlace agrees with the full check, pod by pod", () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const { level, solution } = generatePodLevel(seed, 3);
      // Placing the known packing pod by pod never hits a refusal.
      const placement: Record<string, string> = {};
      for (const pod of level.pods) {
        expect(canPlace(level, placement, pod.id, solution[pod.id])).toBeNull();
        placement[pod.id] = solution[pod.id];
      }
      expect(checkPlacement(level, placement)).toBeNull();
    }
  });

  it("scores levels and speed", () => {
    expect(scorePodPacker(3, 60)).toBe(2100 + 600);
  });
});

describe("player names", () => {
  it("accepts ordinary names and tidies spaces", () => {
    expect(cleanPlayerName("  Ryan   B. ")).toBe("Ryan B.");
    expect(cleanPlayerName("kalamari_fan-2")).toBe("kalamari_fan-2");
    expect(cleanPlayerName("Señora")).toBe("Señora");
  });
  it("refuses too short, too long, odd characters and blocked words", () => {
    expect(cleanPlayerName("a")).toBeNull();
    expect(cleanPlayerName("x".repeat(17))).toBeNull();
    expect(cleanPlayerName("<script>")).toBeNull();
    expect(cleanPlayerName("Tang Ina Mo")).toBeNull();
  });
});

describe("Code Sprint", () => {
  it("picks a snippet from the seed, the same every time", () => {
    expect(snippetFor(3)).toEqual(snippetFor(3));
    expect(SNIPPETS.map((s) => s.id)).toContain(snippetFor(3).id);
  });

  it("rewards accuracy over speed", () => {
    const code = SNIPPETS[0].code;
    const clean = scoreSprint(code, code, 30);
    expect(clean.accuracy).toBe(1);
    expect(clean.finished).toBe(true);
    const sloppy = scoreSprint(code, code.replace(/e/g, "x"), 30);
    expect(sloppy.accuracy).toBeLessThan(1);
    expect(sloppy.score).toBeLessThan(clean.score);
  });

  it("measures WPM on correct characters only", () => {
    const code = "a".repeat(300);
    expect(scoreSprint(code, code, 60).wpm).toBe(60); // 300 chars = 60 words in a minute
    expect(scoreSprint(code, code, 3).wpm).toBeGreaterThan(MAX_HUMAN_WPM);
  });
});
