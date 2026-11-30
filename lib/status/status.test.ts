import { describe, expect, it, vi } from "vitest";
import { isCronAuthorized } from "@/lib/cron";
import { contentSecurityPolicy } from "@/lib/security/csp";
import { checkUrl, statusTargets } from "./check";
import { SELF, type CheckResult } from "./types";
import { dayTone, overallState, uptimePercent, uptimeSeries } from "./uptime";

const NOW = () => new Date("2026-11-30T04:00:00Z");

/** A clock that moves 120ms between the two reads checkUrl makes. */
function clock() {
  let t = 1_000;
  return () => (t += 120);
}

const result = (target: string, ok: boolean): CheckResult => ({
  target,
  url: target === SELF ? null : `https://${target}.example`,
  ok,
  statusCode: ok ? 200 : 503,
  latencyMs: ok ? 100 : null,
  error: ok ? null : "HTTP 503",
  checkedAt: NOW().toISOString(),
});

describe("statusTargets", () => {
  it("checks the statusUrl when there is one, else the live site, and skips the rest", () => {
    expect(
      statusTargets([
        { slug: "a", liveUrl: "https://a.example", statusUrl: null },
        { slug: "b", liveUrl: "https://b.example", statusUrl: "https://b.example/api/health" },
        { slug: "c", liveUrl: null, statusUrl: null },
        { slug: "d", liveUrl: "ftp://d.example", statusUrl: null },
      ])
    ).toEqual([
      { target: "a", url: "https://a.example" },
      { target: "b", url: "https://b.example/api/health" },
    ]);
  });
});

describe("checkUrl", () => {
  const target = { target: "a", url: "https://a.example" };

  it("is up for an answer below 400, timed to the response", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("ok", { status: 200 }));
    const r = await checkUrl(target, { fetcher, clock: clock(), now: NOW });
    expect(r).toMatchObject({ target: "a", ok: true, statusCode: 200, latencyMs: 120, error: null, checkedAt: "2026-11-30T04:00:00.000Z" });
    expect(fetcher.mock.calls[0][1]).toMatchObject({ method: "GET", redirect: "follow" });
  });

  it("is down for an error status", async () => {
    const r = await checkUrl(target, { fetcher: vi.fn().mockResolvedValue(new Response("", { status: 503 })), clock: clock(), now: NOW });
    expect(r).toMatchObject({ ok: false, statusCode: 503, error: "HTTP 503" });
  });

  it("is down when it times out or nothing answers", async () => {
    const timeout = Object.assign(new Error("timed out"), { name: "TimeoutError" });
    const slow = await checkUrl(target, { fetcher: vi.fn().mockRejectedValue(timeout), clock: clock(), now: NOW });
    expect(slow).toMatchObject({ ok: false, statusCode: null, latencyMs: null, error: "Timed out after 5s" });
    const gone = await checkUrl(target, { fetcher: vi.fn().mockRejectedValue(new TypeError("fetch failed")), clock: clock(), now: NOW });
    expect(gone.error).toMatch(/No answer/);
  });
});

describe("uptime", () => {
  const today = new Date("2026-11-30T04:00:00Z"); // Nov 30 in Manila

  it("lays out 30 Manila days, oldest first, with gaps as zero", () => {
    const series = uptimeSeries(
      [
        { target: "a", day: "2026-11-30", total: 48, up: 48 },
        { target: "a", day: "2026-11-01", total: 10, up: 5 },
        { target: "b", day: "2026-11-30", total: 48, up: 0 },
      ],
      "a",
      today
    );
    expect(series).toHaveLength(30);
    expect(series[0]).toEqual({ day: "2026-11-01", total: 10, up: 5 });
    expect(series[29]).toEqual({ day: "2026-11-30", total: 48, up: 48 });
    expect(series[15].total).toBe(0);
    expect(uptimePercent(series)).toBe(91.3); // 53 of 58, rounded down
  });

  it("has no percentage without checks", () => {
    expect(uptimePercent(uptimeSeries([], "a", today))).toBeNull();
  });

  it("colours a day by how much of it was up", () => {
    expect(dayTone({ day: "d", total: 0, up: 0 })).toBe("none");
    expect(dayTone({ day: "d", total: 48, up: 48 })).toBe("up");
    expect(dayTone({ day: "d", total: 48, up: 45 })).toBe("partial");
    expect(dayTone({ day: "d", total: 48, up: 20 })).toBe("down");
  });

  it("sums everything up in one state; this site degraded is only partial", () => {
    expect(overallState([])).toBe("unknown");
    expect(overallState([result("a", true), result(SELF, true)])).toBe("up");
    expect(overallState([result("a", false), result("b", true), result(SELF, true)])).toBe("partial");
    expect(overallState([result("a", false), result("b", false), result(SELF, true)])).toBe("down");
    expect(overallState([result("a", true), result(SELF, false)])).toBe("partial");
  });
});

describe("isCronAuthorized", () => {
  it("takes only the exact Bearer secret, and nothing without a secret", () => {
    expect(isCronAuthorized("Bearer s3cret", "s3cret")).toBe(true);
    expect(isCronAuthorized("Bearer s3cre", "s3cret")).toBe(false);
    expect(isCronAuthorized("s3cret", "s3cret")).toBe(false);
    expect(isCronAuthorized(null, "s3cret")).toBe(false);
    expect(isCronAuthorized("Bearer ", undefined)).toBe(false);
  });
});

describe("contentSecurityPolicy", () => {
  it("keeps production strict, and allows what the features need", () => {
    const csp = contentSecurityPolicy({ development: false, r2AccountId: "abc123", preview: false });
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("worker-src 'self' blob:");
    expect(csp).toContain("script-src 'self' 'unsafe-inline' blob:"); // troika's worker imports blob scripts
    expect(csp).toContain("connect-src 'self' https://abc123.r2.cloudflarestorage.com");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("frame-src 'none'");
    expect(csp).not.toContain("vercel.live");
  });

  it("adds eval for next dev and the toolbar for previews", () => {
    expect(contentSecurityPolicy({ development: true, preview: false })).toContain("'unsafe-eval'");
    const preview = contentSecurityPolicy({ development: false, preview: true });
    expect(preview).toContain("frame-src https://vercel.live");
    expect(preview).toMatch(/connect-src 'self' https:\/\/vercel\.live/);
  });
});
