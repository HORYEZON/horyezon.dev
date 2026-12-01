/**
 * lib/ring.ts — the Horyezon ring's geometry, and nothing else.
 *
 * Split out of lib/brand.ts (which documents how these numbers were measured
 * off the original logo) so that <Logo>, which ships to the browser inside
 * the site's header, carries only these few numbers and not the Logo
 * Studio's settings code. lib/brand.ts re-exports both.
 */

export const RING = {
  /** Dash pattern in degrees (see above). */
  patternDeg: [333, 4.5, 6, 6, 6, 4.5],
  /** Rotation that starts the pattern at the end of the break. */
  startDeg: 138.5,
  /**
   * True to the original: thin bands, for sizes of 48px and up. The inner band
   * reaches 0.25 units under the outer one, which is drawn on top: two strokes
   * that only touch leave a dark anti-aliasing seam between them.
   */
  mark: { outer: { r: 44.6, width: 2.9 }, inner: { r: 41.85, width: 3.1 } },
  /** On the black tile, with thicker bands so the ring survives at 16–32px. */
  tile: { outer: { r: 35.5, width: 5 }, inner: { r: 30.8, width: 4.9 } },
} as const;

/** The break pattern as stroke-dasharray lengths for a circle of this radius. */
export function ringDasharray(radius: number): string {
  const unit = (2 * Math.PI * radius) / 360; // one degree of arc, in SVG units
  return RING.patternDeg.map((deg) => (deg * unit).toFixed(3)).join(" ");
}
