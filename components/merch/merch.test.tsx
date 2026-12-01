/**
 * Merch: every product draws, the logo stays in its print area, the
 * built-in designs pass Admin → Merch's own checks, and download names.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { builtInMerch } from "@/content/merch";
import { inputSchema } from "@/lib/admin/schema";
import { getResource } from "@/lib/admin/resources";
import { DEFAULT_LOGO } from "@/lib/brand";
import { MERCH, MERCH_PRODUCTS, logoBox, merchFileName, type MerchDesignSettings } from "@/lib/merch";
import { MerchMockup } from "./MerchMockup";

const base: MerchDesignSettings = {
  product: "tee",
  variant: "crew",
  color: "#111114",
  logoStyle: "mark",
  logoColors: "studio",
  logoColor: "#FFFFFF",
  logoSize: 60,
  logoX: 0,
  logoY: 0,
  background: "#F4F4F6",
};

describe("the products", () => {
  it("each has types, a usual colour and a print area on the canvas", () => {
    for (const product of MERCH_PRODUCTS) {
      const { variants, print, color } = MERCH[product];
      expect(variants.length).toBeGreaterThan(0);
      expect(color).toMatch(/^#[0-9A-F]{6}$/i);
      expect(print.x).toBeGreaterThanOrEqual(0);
      expect(print.y).toBeGreaterThanOrEqual(0);
      expect(print.x + print.width).toBeLessThanOrEqual(1000);
      expect(print.y + print.height).toBeLessThanOrEqual(1000);
    }
  });

  it("each draws, in every type, with the ring on it", () => {
    for (const product of MERCH_PRODUCTS) {
      for (const { value } of MERCH[product].variants) {
        const svg = renderToStaticMarkup(<MerchMockup design={{ ...base, product, variant: value }} logo={DEFAULT_LOGO} uid={`t-${product}`} withBackground />);
        expect(svg).toContain('viewBox="0 0 1000 1000"');
        // Two bands of the ring, at least (the sticker sheet has four stickers).
        expect((svg.match(/stroke-dasharray/g) ?? []).length).toBeGreaterThanOrEqual(2);
        expect(svg).toContain(base.background);
      }
    }
  });

  it("one colour paints both bands in it; the tile adds the black square", () => {
    const one = renderToStaticMarkup(<MerchMockup design={{ ...base, logoColors: "one", logoColor: "#C9A227" }} logo={DEFAULT_LOGO} uid="one" />);
    expect((one.match(/stroke="#C9A227"/g) ?? []).length).toBe(2);
    const tile = renderToStaticMarkup(<MerchMockup design={{ ...base, logoStyle: "tile" }} logo={DEFAULT_LOGO} uid="tile" />);
    expect(tile).toContain('rx="22"');
  });
});

describe("logoBox", () => {
  it("centres the logo at its share of the print area's width", () => {
    const area = MERCH.tee.print;
    const box = logoBox("tee", { logoSize: 50, logoX: 0, logoY: 0 });
    expect(box.size).toBe(Math.round(area.width / 2));
    // Within a pixel: the box is in whole pixels.
    expect(Math.abs(box.x + box.size / 2 - (area.x + area.width / 2))).toBeLessThanOrEqual(1);
  });

  it("never leaves the print area, however far it's pushed", () => {
    for (const product of MERCH_PRODUCTS) {
      const area = MERCH[product].print;
      for (const [logoX, logoY] of [[-50, -50], [50, 50], [50, -50]]) {
        const box = logoBox(product, { logoSize: 100, logoX, logoY });
        expect(box.x).toBeGreaterThanOrEqual(area.x);
        expect(box.y).toBeGreaterThanOrEqual(area.y);
        expect(box.x + box.size).toBeLessThanOrEqual(area.x + area.width);
        expect(box.y + box.size).toBeLessThanOrEqual(area.y + area.height);
      }
    }
  });
});

describe("designs", () => {
  it("the built-in designs pass Admin → Merch's checks", () => {
    const schema = inputSchema(getResource("merch")!);
    for (const design of builtInMerch) expect(schema.safeParse(design).success).toBe(true);
  });

  it("refuses a size or a nudge out of range", () => {
    const schema = inputSchema(getResource("merch")!);
    expect(schema.safeParse({ ...builtInMerch[0], logoSize: 5 }).success).toBe(false);
    expect(schema.safeParse({ ...builtInMerch[0], logoX: 80 }).success).toBe(false);
    expect(schema.safeParse({ ...builtInMerch[0], product: "spaceship" }).success).toBe(false);
  });

  it("names downloads safely", () => {
    expect(merchFileName("Ring tee — Black!", "png")).toBe("ring-tee-black.png");
    expect(merchFileName("Mug transparent", "png")).toBe("mug-transparent.png");
    expect(merchFileName("¿¡!", "svg")).toBe("merch.svg");
  });
});
