import { describe, expect, it } from "vitest";
import { RING, ringDasharray, ringSvg } from "./brand";

describe("ring geometry", () => {
  it("the break pattern covers exactly one full turn", () => {
    expect(RING.patternDeg.reduce((sum, deg) => sum + deg, 0)).toBe(360);
  });

  it("dash lengths add up to the circle's circumference at any radius", () => {
    for (const radius of [RING.mark.outer.r, RING.mark.inner.r, RING.tile.outer.r, 10]) {
      const total = ringDasharray(radius)
        .split(" ")
        .reduce((sum, part) => sum + Number(part), 0);
      expect(total).toBeCloseTo(2 * Math.PI * radius, 1);
    }
  });

  it("the inner band reaches under the outer band (no seam)", () => {
    for (const variant of ["mark", "tile"] as const) {
      const { outer, inner } = RING[variant];
      const innerOuterEdge = inner.r + inner.width / 2;
      const outerInnerEdge = outer.r - outer.width / 2;
      expect(innerOuterEdge).toBeGreaterThan(outerInnerEdge);
    }
  });

  it("builds a standalone SVG without pathLength (librsvg ignores it)", () => {
    const svg = ringSvg();
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).not.toContain("pathLength");
    expect(svg).toContain('rx="22"');
    expect(ringSvg({ background: "none" })).not.toContain("<rect");
  });
});
