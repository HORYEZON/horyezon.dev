/**
 * Pages and date ranges for the long lists (/log, release notes, Admin →
 * Ship log): bad addresses fall back, pages clamp, links stay plain.
 */
import { describe, expect, it } from "vitest";
import { DEFAULT_PAGE_SIZE, inDateRange, listHref, pageSize, pageWindow, paginate, readListQuery, validDay } from "./paging";

describe("readListQuery", () => {
  it("reads page, size and dates", () => {
    expect(readListQuery({ page: "3", per: "20", from: "2026-11-01", to: "2026-11-30" })).toEqual({ page: 3, per: 20, from: "2026-11-01", to: "2026-11-30" });
  });

  it("falls back on anything odd", () => {
    expect(readListQuery({ page: "-2", per: "1000", from: "yesterday", to: "2026-02-30" })).toEqual({ page: 1, per: DEFAULT_PAGE_SIZE, from: null, to: null });
    expect(readListQuery({})).toEqual({ page: 1, per: 10, from: null, to: null });
    expect(readListQuery({ page: ["2", "5"], per: ["5"] })).toMatchObject({ page: 2, per: 5 });
  });

  it("swaps a From that's after the To", () => {
    expect(readListQuery({ from: "2026-12-01", to: "2026-11-01" })).toMatchObject({ from: "2026-11-01", to: "2026-12-01" });
  });
});

describe("helpers", () => {
  it("validDay accepts real days only", () => {
    expect(validDay("2026-11-29")).toBe("2026-11-29");
    expect(validDay("2026-02-30")).toBeNull();
    expect(validDay("29/11/2026")).toBeNull();
    expect(validDay(null)).toBeNull();
  });

  it("pageSize keeps 5, 10 or 20", () => {
    expect([pageSize("5"), pageSize(20), pageSize("7"), pageSize(null)]).toEqual([5, 20, 10, 10]);
  });

  it("inDateRange includes both ends and leaves open ends open", () => {
    expect(inDateRange("2026-11-29T00:00:00.000Z", "2026-11-29", "2026-11-29")).toBe(true);
    expect(inDateRange("2026-11-30T00:00:00.000Z", null, "2026-11-29")).toBe(false);
    expect(inDateRange("2026-11-28T00:00:00.000Z", "2026-11-29", null)).toBe(false);
    expect(inDateRange("2026-01-01", null, null)).toBe(true);
  });
});

describe("paginate", () => {
  const items = Array.from({ length: 23 }, (_, i) => i + 1);

  it("slices a page and says where it is", () => {
    expect(paginate(items, 2, 10)).toEqual({ items: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20], page: 2, pages: 3, total: 23, first: 11, last: 20 });
    expect(paginate(items, 3, 10)).toMatchObject({ items: [21, 22, 23], first: 21, last: 23 });
  });

  it("clamps a page past the end, and handles an empty list", () => {
    expect(paginate(items, 99, 20)).toMatchObject({ page: 2, items: [21, 22, 23] });
    expect(paginate([], 4, 5)).toEqual({ items: [], page: 1, pages: 1, total: 0, first: 0, last: 0 });
  });

  it("offers the ends and the neighbours, with gaps", () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(1, 4)).toEqual([1, 2, 3, 4]);
    expect(pageWindow(10, 20)).toEqual([1, "gap", 9, 10, 11, "gap", 20]);
    // A gap of one page shows the page instead of "…".
    expect(pageWindow(4, 20)).toEqual([1, 2, 3, 4, 5, "gap", 20]);
  });
});

describe("listHref", () => {
  it("keeps the plain address plain", () => {
    expect(listHref("/log", { page: 1, per: 10, from: null })).toBe("/log");
  });

  it("changes one thing and keeps the rest", () => {
    const current = { product: "kalamari-arts", from: "2026-11-01", to: null, per: 20, page: 3 };
    expect(listHref("/log", current, { page: 4 })).toBe("/log?product=kalamari-arts&from=2026-11-01&per=20&page=4");
    expect(listHref("/log", current, { from: null, page: null })).toBe("/log?product=kalamari-arts&per=20");
  });
});
