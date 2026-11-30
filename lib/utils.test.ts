import { describe, expect, it } from "vitest";
import { clamp, cn, slugify, timeAgo } from "./utils";

describe("cn", () => {
  it("joins truthy class names only", () => {
    expect(cn("a", false, null, undefined, "b")).toBe("a b");
  });
});

describe("slugify", () => {
  it("lowercases, strips accents and collapses separators", () => {
    expect(slugify("  Kalamari — House of Arts!  ")).toBe("kalamari-house-of-arts");
    expect(slugify("Señor Café")).toBe("senor-cafe");
    expect(slugify("scriptovernovel.music")).toBe("scriptovernovel-music");
  });
});

describe("timeAgo", () => {
  const now = new Date("2026-11-30T12:00:00Z");
  it("rounds down to the largest unit", () => {
    expect(timeAgo(new Date("2026-11-30T11:59:30Z"), now)).toBe("just now");
    expect(timeAgo(new Date("2026-11-30T09:00:00Z"), now)).toBe("3h ago");
    expect(timeAgo(new Date("2026-11-28T12:00:00Z"), now)).toBe("2d ago");
    expect(timeAgo(new Date("2025-11-30T12:00:00Z"), now)).toBe("1y ago");
  });
  it("never goes negative for a future date", () => {
    expect(timeAgo(new Date("2026-12-01T00:00:00Z"), now)).toBe("just now");
  });
});

describe("clamp", () => {
  it("keeps a value inside its range", () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(clamp(2, 0, 3)).toBe(2);
  });
});
