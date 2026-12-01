/**
 * The footer's and header's modules (v0.15): the marquee's schedule and
 * limits, its built-in line, and who the visitor count leaves out.
 */
import { describe, expect, it, vi } from "vitest";
import { builtInMarquee } from "@/content/marquee";
import { inputSchema } from "@/lib/admin/schema";
import { getResource } from "@/lib/admin/resources";
import { isMarqueeLive, marqueeFontSize, marqueeSpeed } from "@/lib/marquee";

vi.mock("@/lib/db", () => ({ db: null, requireDb: vi.fn() }));
const { isAutomated } = await import("@/lib/visitors");

describe("marquee", () => {
  const line = (startsAt: string | null, endsAt: string | null) => ({ startsAt, endsAt });

  it("shows within its days, both ends included, and without limits when empty", () => {
    expect(isMarqueeLive(line(null, null), "2026-12-01")).toBe(true);
    expect(isMarqueeLive(line("2026-12-01T00:00:00.000Z", "2026-12-25T00:00:00.000Z"), "2026-12-01")).toBe(true);
    expect(isMarqueeLive(line("2026-12-01T00:00:00.000Z", "2026-12-25T00:00:00.000Z"), "2026-12-25")).toBe(true);
    expect(isMarqueeLive(line("2026-12-02T00:00:00.000Z", null), "2026-12-01")).toBe(false);
    expect(isMarqueeLive(line(null, "2026-11-30T00:00:00.000Z"), "2026-12-01")).toBe(false);
  });

  it("keeps sizes and speeds within what the strip can use", () => {
    expect(marqueeFontSize("lg")).toBe("1.125rem");
    expect(marqueeFontSize("huge")).toBe("0.8125rem");
    expect([marqueeSpeed(2), marqueeSpeed(30), marqueeSpeed(500), marqueeSpeed(Number.NaN)]).toEqual([5, 30, 120, 30]);
  });

  it("the built-in line passes Admin → Marquee's own validation, and stays a draft", () => {
    const schema = inputSchema(getResource("marquee")!);
    for (const item of builtInMarquee) {
      expect(schema.safeParse({ ...item, startsAt: "", endsAt: "" }).success).toBe(true);
      expect(item.published).toBe(false);
    }
  });

  it("refuses a speed outside 5–120 seconds", () => {
    const schema = inputSchema(getResource("marquee")!);
    const base = { ...builtInMarquee[0], startsAt: "", endsAt: "" };
    expect(schema.safeParse({ ...base, speed: 2 }).success).toBe(false);
    expect(schema.safeParse({ ...base, speed: 121 }).success).toBe(false);
  });
});

describe("visitor count", () => {
  it("leaves out crawlers, link previews, test tools and the nameless", () => {
    for (const agent of [
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "facebookexternalhit/1.1",
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0.0.0 Safari/537.36",
      "Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 Chrome-Lighthouse",
      "curl/8.4.0",
      null,
    ]) {
      expect(isAutomated(agent)).toBe(true);
    }
  });

  it("counts people's browsers", () => {
    expect(isAutomated("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1")).toBe(false);
    expect(isAutomated("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")).toBe(false);
  });
});
