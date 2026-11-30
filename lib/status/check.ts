/**
 * lib/status/check.ts — checking one URL, and choosing what to check.
 *
 * A check is a plain GET with a 5-second limit: up means any answer below
 * 400 (redirects are followed), down means an error status, a timeout or no
 * answer at all. The time is measured to the response headers, which is what
 * a visitor waits for before anything starts to arrive.
 *
 * `fetcher` and `clock` are parameters only so the tests can stand in for the
 * network and the time.
 */
import type { Project } from "@/lib/content/types";
import type { CheckResult } from "./types";

export const CHECK_TIMEOUT_MS = 5_000;
const USER_AGENT = "horyezon-status/1.0 (+https://horyezon.dev/status)";

export type StatusTarget = { target: string; url: string };

/** Published projects with something to check: their statusUrl, else their live site. */
export function statusTargets(projects: Pick<Project, "slug" | "liveUrl" | "statusUrl">[]): StatusTarget[] {
  return projects.flatMap((project) => {
    const url = project.statusUrl ?? project.liveUrl;
    return url && /^https?:\/\//i.test(url) ? [{ target: project.slug, url }] : [];
  });
}

export async function checkUrl(
  { target, url }: StatusTarget,
  { fetcher = fetch, clock = () => performance.now(), now = () => new Date() }: { fetcher?: typeof fetch; clock?: () => number; now?: () => Date } = {}
): Promise<CheckResult> {
  const checkedAt = now().toISOString();
  const started = clock();
  try {
    const response = await fetcher(url, {
      method: "GET",
      redirect: "follow",
      cache: "no-store",
      headers: { "user-agent": USER_AGENT },
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
    });
    const latencyMs = Math.round(clock() - started);
    // Only the status matters: let the connection go without reading the page.
    await response.body?.cancel().catch(() => {});
    const ok = response.status < 400;
    return { target, url, ok, statusCode: response.status, latencyMs, error: ok ? null : `HTTP ${response.status}`, checkedAt };
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    return {
      target,
      url,
      ok: false,
      statusCode: null,
      latencyMs: null,
      error: timedOut ? `Timed out after ${CHECK_TIMEOUT_MS / 1000}s` : "No answer (DNS, TLS or connection failed)",
      checkedAt,
    };
  }
}
