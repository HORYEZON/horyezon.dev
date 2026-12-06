/**
 * lib/status/types.ts — the shapes the status checks produce.
 *
 * No server imports, so components (the status page, the home terminal, the
 * footer) can use the types too.
 */

/** "self" is this site; anything else is a project slug. */
export const SELF = "self";

/** One check of one target. */
export type CheckResult = {
  target: string;
  /** What was requested. null for this site, which is checked from inside. */
  url: string | null;
  ok: boolean;
  statusCode: number | null;
  latencyMs: number | null;
  /** Why it isn't ok ("Timed out after 5s", "HTTP 503"), else null. */
  error: string | null;
  /** ISO time. */
  checkedAt: string;
};

/** One Manila day of recorded checks for one target. */
export type UptimeDay = { day: string; total: number; up: number };

/**
 * "maintenance" (v1.6): everything answers, but a product's own maintenance
 * switch is on (lib/status/maintenance.ts). Only /status works it out; the
 * checks themselves never say it.
 */
export type OverallState = "up" | "partial" | "down" | "unknown" | "maintenance";

export type StatusReport = {
  /**
   * live: just checked (cached for up to 5 minutes);
   * recorded: the newest checks the cron saved (during a build, or with checks off);
   * none: nothing checked yet.
   */
  source: "live" | "recorded" | "none";
  results: CheckResult[];
  /** Per target, the last 30 Manila days, oldest first. Empty without a database. */
  uptime: Record<string, UptimeDay[]>;
  overall: OverallState;
};
