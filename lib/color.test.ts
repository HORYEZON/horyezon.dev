import { describe, expect, it } from "vitest";
import { contrast, hexToRgb, suggestBackgrounds } from "./color";

describe("colour maths", () => {
  it("reads #RRGGBB and #RGB", () => {
    expect(hexToRgb("#7AD6FA")).toEqual([122, 214, 250]);
    expect(hexToRgb("#fff")).toEqual([255, 255, 255]);
    expect(() => hexToRgb("blue")).toThrow();
  });

  it("measures WCAG contrast", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrast("#7AD6FA", "#7AD6FA")).toBe(1);
    expect(contrast("#FFFFFF", "#040205")).toBeGreaterThan(19);
  });

  it("suggests only backgrounds that keep every ring readable, best first", () => {
    const rings = ["#FFFFFF", "#7AD6FA"];
    const suggestions = suggestBackgrounds(rings);
    expect(suggestions.length).toBeGreaterThan(3);
    for (const bg of suggestions) for (const ring of rings) expect(contrast(bg, ring)).toBeGreaterThanOrEqual(3);
    expect(suggestions).not.toContain("#FAFAFB"); // white rings vanish on paper
    const worst = (bg: string) => Math.min(...rings.map((ring) => contrast(bg, ring)));
    expect(worst(suggestions[0])).toBeGreaterThanOrEqual(worst(suggestions.at(-1)!));
  });
});
