/**
 * lib/games/random.ts — a seeded random number generator.
 *
 * Every game builds its puzzle from a seed with this, so the browser and the
 * server get the SAME puzzle from the same number. That's what lets the
 * server check a submitted answer: it rebuilds the puzzle from the session's
 * seed and verifies the answer against it.
 *
 * mulberry32: tiny, fast, good enough for games (not for security).
 */
export type Rng = () => number;

export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number in [min, max], inclusive. */
export function int(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

export function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

/** A shuffled copy (Fisher–Yates). */
export function shuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** A fresh seed for a new round (not secret; see each game). */
export function newSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}
