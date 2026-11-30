/**
 * lib/rate-limit.ts — a small fixed-window rate limiter held in memory.
 *
 * Ported from kalamari.arts. On Vercel each serverless instance keeps its own
 * counters, so this is a speed bump, not a global quota. That's the right
 * trade here: the alternative (Redis) adds a service and a point of failure
 * to features whose worst case is a spammed form the owner can clear.
 *
 * There must be exactly ONE copy of the counters: every caller imports from
 * here. (A second copy would quietly allow double the configured budget.)
 *
 *   const limit = rateLimit(`contact:${ipHash}`, 5, 10 * 60_000);
 *   if (!limit.ok) return tooManyRequests(limit.retryAfterSec);
 */

interface Window {
  count: number;
  resetAt: number;
}

const windows = new Map<string, Window>();

/** Drop expired entries once the map gets big, so it can't grow without bound. */
function sweep(now: number) {
  if (windows.size < 5000) return;
  for (const [key, window] of windows) {
    if (window.resetAt <= now) windows.delete(key);
  }
}

export interface RateLimitResult {
  ok: boolean;
  retryAfterSec: number;
}

/** Counts one hit against `key`; `ok: false` once there are more than `limit` in the window. */
export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  sweep(now);

  const existing = windows.get(key);
  if (!existing || existing.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSec: 0 };
  }

  existing.count++;
  if (existing.count > limit) {
    return { ok: false, retryAfterSec: Math.ceil((existing.resetAt - now) / 1000) };
  }
  return { ok: true, retryAfterSec: 0 };
}

/** The 429 every rate-limited route returns. */
export function tooManyRequests(retryAfterSec: number): Response {
  return Response.json(
    { error: "You're going a little fast. Try again in a moment." },
    { status: 429, headers: { "Retry-After": String(Math.max(1, retryAfterSec)) } }
  );
}
