/**
 * lib/games/logoquiz.ts — Guess the Logo and Where Does It Belong?, as pure
 * functions over a list of logos (lib/games/logos.ts, server only).
 *
 * Guess the Logo: ten rounds, each a logo and four names. The wrong names
 * come from the same field when it has enough (React among Vue, Svelte and
 * Angular is a real question; React among PostgreSQL and Docker isn't).
 * Rounds get harder: in colour, then plain, then only part of the logo.
 *
 * Where Does It Belong?: twelve logos, three from each field, every one a
 * tool that clearly lives in one place.
 *
 * Both are built from the session's seed. The browser gets the drawings and
 * the names, never the answers; the server keeps those (GameSession.secret).
 */
import { createRng, shuffle } from "./random";

export type Domain = "frontend" | "backend" | "database" | "devops";
export const DOMAINS: Domain[] = ["frontend", "backend", "database", "devops"];
export const DOMAIN_LABELS: Record<Domain, string> = { frontend: "Frontend", backend: "Backend", database: "Database", devops: "DevOps" };

export type LogoData = { slug: string; title: string; hex: string; path: string; domain: Domain; sortable: boolean };

export const GUESS_ROUNDS = 10;
export const SORT_PER_DOMAIN = 3;

/** How a round's logo is shown. */
export type Reveal = "colour" | "plain" | "part";
export function revealFor(round: number): Reveal {
  return round < 3 ? "colour" : round < 6 ? "plain" : "part";
}

/** What the player sees in a round: the drawing and four names. */
export type PublicGuessRound = { path: string; hex: string; reveal: Reveal; choices: string[] };

export function generateGuessLogo(seed: number, logos: LogoData[]): { rounds: PublicGuessRound[]; answers: number[] } {
  const rng = createRng(seed);
  const picked = shuffle(rng, logos).slice(0, GUESS_ROUNDS);
  const rounds: PublicGuessRound[] = [];
  const answers: number[] = [];
  picked.forEach((logo, round) => {
    const sameField = logos.filter((other) => other.slug !== logo.slug && other.domain === logo.domain);
    const others = logos.filter((other) => other.slug !== logo.slug && other.domain !== logo.domain);
    const wrong = [...shuffle(rng, sameField), ...shuffle(rng, others)].slice(0, 3);
    const choices = shuffle(rng, [logo, ...wrong]);
    rounds.push({ path: logo.path, hex: logo.hex, reveal: revealFor(round), choices: choices.map((choice) => choice.title) });
    answers.push(choices.indexOf(logo));
  });
  return { rounds, answers };
}

/** 100 per right answer, plus up to 500 for speed when at least one was right. */
export function scoreGuessLogo(correct: number, seconds: number): number {
  return correct * 100 + (correct > 0 ? Math.max(0, Math.round(500 - seconds * 4)) : 0);
}

/** What the player sorts: drawings and names, no fields. */
export type SortItem = { slug: string; title: string; hex: string; path: string };

export function generateStackSort(seed: number, logos: LogoData[]): { items: SortItem[]; answers: Record<string, Domain> } {
  const rng = createRng(seed);
  const chosen = DOMAINS.flatMap((domain) => shuffle(rng, logos.filter((logo) => logo.sortable && logo.domain === domain)).slice(0, SORT_PER_DOMAIN));
  const items = shuffle(rng, chosen);
  return {
    items: items.map(({ slug, title, hex, path }) => ({ slug, title, hex, path })),
    answers: Object.fromEntries(items.map((logo) => [logo.slug, logo.domain])),
  };
}

/** Right placements out of all; every item must be placed. 100 each, plus up to 400 for speed, in proportion. */
export function scoreStackSort(placements: Record<string, string>, answers: Record<string, Domain>, seconds: number): { correct: number; score: number } {
  const slugs = Object.keys(answers);
  const correct = slugs.filter((slug) => placements[slug] === answers[slug]).length;
  const speed = Math.max(0, Math.round(400 - seconds * 4));
  return { correct, score: correct * 100 + Math.round((speed * correct) / slugs.length) };
}
