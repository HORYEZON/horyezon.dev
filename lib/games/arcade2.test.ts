import { describe, expect, it } from "vitest";
import { parseGrade } from "./grading";
import { IN_ORDER_ROUNDS, SEQUENCES, generateInOrder, isPermutation, scoreInOrder } from "./inorder";
import { DOMAINS, GUESS_ROUNDS, generateGuessLogo, generateStackSort, revealFor, scoreGuessLogo, scoreStackSort } from "./logoquiz";
import { TECH_LOGOS } from "./logos";
import { PICK_STACK_ROUNDS, SCENARIOS, generatePickStack, isRealReason, scorePickStack } from "./pickstack";

const SEEDS = Array.from({ length: 60 }, (_, i) => 1000 + i * 7919);

describe("the logos", () => {
  it("are all drawable, named once each, with enough clear ones per field to sort", () => {
    expect(new Set(TECH_LOGOS.map((l) => l.slug)).size).toBe(TECH_LOGOS.length);
    for (const logo of TECH_LOGOS) {
      expect(logo.path).toMatch(/^[Mm]/); // an SVG path, starting with a move
      expect(logo.hex).toMatch(/^#[0-9A-F]{6}$/i);
    }
    for (const domain of DOMAINS) expect(TECH_LOGOS.filter((l) => l.domain === domain && l.sortable).length).toBeGreaterThanOrEqual(6);
  });
});

describe("Guess the Logo", () => {
  it("has ten rounds of four different names, the answer among them, wrong ones from the same field", () => {
    for (const seed of SEEDS) {
      const { rounds, answers } = generateGuessLogo(seed, TECH_LOGOS);
      expect(rounds).toHaveLength(GUESS_ROUNDS);
      rounds.forEach((round, i) => {
        expect(new Set(round.choices).size).toBe(4);
        const answer = TECH_LOGOS.find((l) => l.title === round.choices[answers[i]])!;
        expect(answer.path).toBe(round.path); // the drawing is the answer's
        for (const name of round.choices) expect(TECH_LOGOS.find((l) => l.title === name)!.domain).toBe(answer.domain);
      });
      // Every logo at most once a game.
      expect(new Set(rounds.map((r) => r.path)).size).toBe(GUESS_ROUNDS);
    }
  });

  it("is the same game from the same seed, and gets harder as it goes", () => {
    expect(generateGuessLogo(42, TECH_LOGOS)).toEqual(generateGuessLogo(42, TECH_LOGOS));
    expect([0, 2, 3, 5, 6, 9].map(revealFor)).toEqual(["colour", "colour", "plain", "plain", "part", "part"]);
  });

  it("scores 100 a name plus speed, and no speed bonus for none right", () => {
    expect(scoreGuessLogo(10, 30)).toBe(1000 + 380);
    expect(scoreGuessLogo(0, 10)).toBe(0);
  });
});

describe("Where Does It Belong?", () => {
  it("deals three clear tools from each field", () => {
    for (const seed of SEEDS) {
      const { items, answers } = generateStackSort(seed, TECH_LOGOS);
      expect(items).toHaveLength(12);
      for (const domain of DOMAINS) expect(Object.values(answers).filter((d) => d === domain)).toHaveLength(3);
      for (const item of items) expect(TECH_LOGOS.find((l) => l.slug === item.slug)!.sortable).toBe(true);
      // The browser never gets the fields.
      expect(items.every((item) => !("domain" in item))).toBe(true);
    }
  });

  it("scores the right placements, with speed in proportion", () => {
    const { answers } = generateStackSort(7, TECH_LOGOS);
    const allRight = scoreStackSort(answers, answers, 20);
    expect(allRight).toEqual({ correct: 12, score: 1200 + 320 });
    const slugs = Object.keys(answers);
    const twoWrong = { ...answers, [slugs[0]]: answers[slugs[0]] === "frontend" ? "backend" : "frontend", [slugs[1]]: answers[slugs[1]] === "devops" ? "database" : "devops" } as Record<string, string>;
    expect(scoreStackSort(twoWrong, answers, 20).correct).toBe(10);
  });
});

describe("Pick the Stack", () => {
  it("offers, for every brief, one best stack and one of each lesser score", () => {
    expect(SCENARIOS.length).toBeGreaterThanOrEqual(10);
    for (const scenario of SCENARIOS) {
      expect(scenario.options.map((o) => o.points).sort()).toEqual([0, 1, 2, 3]);
      for (const option of scenario.options) expect(option.why.length).toBeGreaterThan(30);
    }
  });

  it("deals five different briefs with their options shuffled, the same from the same seed", () => {
    for (const seed of SEEDS) {
      const rounds = generatePickStack(seed);
      expect(rounds).toHaveLength(PICK_STACK_ROUNDS);
      expect(new Set(rounds.map((r) => r.id)).size).toBe(PICK_STACK_ROUNDS);
    }
    expect(generatePickStack(3)).toEqual(generatePickStack(3));
  });

  it("scores the stacks' points and the reasons' bonuses", () => {
    const rounds = generatePickStack(11);
    const best = rounds.map((r) => r.options.findIndex((o) => o.points === 3));
    expect(scorePickStack(rounds, best, [3, 3, 3, 3, 3])).toEqual({ stackPoints: 15, reasonPoints: 15, score: 1500 + 600 });
    expect(scorePickStack(rounds, best, [9, -2, 0, 0, 0]).reasonPoints).toBe(3); // bonuses clamp to 0–3
  });

  it("counts a real sentence as a reason, not a word", () => {
    expect(isRealReason("Money needs ACID transactions and an audit trail, so Postgres.")).toBe(true);
    expect(isRealReason("idk lol")).toBe(false);
  });
});

describe("Put It in Order", () => {
  it("shuffles four processes, never handing one over already in order", () => {
    for (const seed of SEEDS) {
      const rounds = generateInOrder(seed);
      expect(rounds).toHaveLength(IN_ORDER_ROUNDS);
      for (const round of rounds) {
        const right = SEQUENCES.find((s) => s.id === round.id)!.steps;
        expect(round.steps).not.toEqual(right);
        expect(isPermutation(round, right)).toBe(true);
      }
    }
  });

  it("scores each step in place, a bonus per perfect round, and speed in proportion", () => {
    const rounds = generateInOrder(5);
    const right = rounds.map((r) => SEQUENCES.find((s) => s.id === r.id)!.steps);
    const perfect = scoreInOrder(rounds, right, 50);
    const steps = right.reduce((n, s) => n + s.length, 0);
    expect(perfect).toEqual({ placed: steps, total: steps, perfect: 4, score: steps * 20 + 400 + 200 });
    expect(scoreInOrder(rounds, rounds.map((r) => r.steps), 50).perfect).toBe(0);
  });

  it("rejects an order that isn't the round's steps", () => {
    const [round] = generateInOrder(9);
    expect(isPermutation(round, [...round.steps.slice(1), "Something else"])).toBe(false);
    expect(isPermutation(round, round.steps.slice(1))).toBe(false);
  });
});

describe("the reason grader's reply", () => {
  it("reads the JSON, wherever it sits, and clamps the score", () => {
    expect(parseGrade('{"score": 2, "feedback": "Sensible, but name the trade-offs."}')).toEqual({ score: 2, feedback: "Sensible, but name the trade-offs." });
    expect(parseGrade('Sure! {"score": 7, "feedback": "x"}')).toEqual({ score: 3, feedback: "x" });
    expect(parseGrade("I'd give it a 3")).toBeNull();
    expect(parseGrade('{"score": "lots"}')).toBeNull();
  });
});
