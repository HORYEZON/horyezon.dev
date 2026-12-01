/**
 * lib/games/review.ts — one line of a round's review: shown under the score
 * (Pick the Stack, Where Does It Belong?) and kept with it for Admin →
 * Arcade scores. Client-safe.
 */
export type ReviewLine = {
  label: string;
  value: string;
  /** Extra context: where a logo was placed, a reason's grade and feedback. */
  note?: string;
  /** Right (a 3/3 stack, a logo in its place). */
  good?: boolean;
};
