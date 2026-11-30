/**
 * lib/brand.ts — the Horyezon ring's geometry and colours, in one place.
 *
 * Used by the React logo (components/brand/Logo.tsx), the icon generator
 * (scripts/generate-icons.ts, which also writes app/icon.svg) and the Open
 * Graph cards. No JSX and no "@/" imports, so plain Node scripts can import it.
 *
 * The original (public/brand/horyezon-logo.jpg) is two touching bands, white
 * outside and sky inside, broken at about 7 o'clock by two short dashes.
 * Measured off the 1080px JPG and scaled into a 100 × 100 box:
 *
 *   outer band   centre radius 44.6, width 2.9
 *   inner band   centre radius 41.7, width 2.7
 *   the break    from 111.5° to 138.5°, clockwise from 3 o'clock
 *
 * The break, written in degrees, starting where the ring picks up again:
 *
 *   333° ring · 4.5° gap · 6° dash · 6° gap · 6° dash · 4.5° gap  (= 360°)
 *
 * An SVG circle's stroke starts at 3 o'clock and runs clockwise, so each
 * circle is rotated by 138.5° to start the pattern at the end of the break.
 * The degrees are turned into lengths per radius (ringDasharray) rather than
 * relying on `pathLength`, which some SVG renderers (librsvg, used by sharp)
 * ignore.
 */

export const BRAND = {
  black: "#040205", // the logo's background; also the dark theme's page colour
  white: "#FFFFFF",
  sky: "#7AD6FA",
} as const;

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

/**
 * The ring as a standalone SVG document (for icons and image generation).
 * `background`: "rounded" (the app tile), "square" (full-bleed) or "none".
 */
export function ringSvg({
  variant = "tile",
  background = "rounded",
}: {
  variant?: "tile" | "mark";
  background?: "rounded" | "square" | "none";
} = {}): string {
  const { outer, inner } = RING[variant];
  const bg =
    background === "none"
      ? ""
      : `<rect width="100" height="100"${background === "rounded" ? ' rx="22"' : ""} fill="${BRAND.black}"/>`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">`,
    bg,
    `<g transform="rotate(${RING.startDeg} 50 50)" fill="none" stroke-linecap="butt">`,
    // Inner band first: the outer one is drawn over the overlap (see RING.mark).
    `<circle cx="50" cy="50" r="${inner.r}" stroke="${BRAND.sky}" stroke-width="${inner.width}" stroke-dasharray="${ringDasharray(inner.r)}"/>`,
    `<circle cx="50" cy="50" r="${outer.r}" stroke="${BRAND.white}" stroke-width="${outer.width}" stroke-dasharray="${ringDasharray(outer.r)}"/>`,
    `</g>`,
    `</svg>`,
  ].join("");
}
