/**
 * lib/status/uptime.ts — turning recorded checks into what the page shows.
 *
 * Pure functions (no database, no clock of their own), so they're tested
 * directly: the 30-day bars, the percentage, and the one-line overall state.
 */
import { manilaDay } from "@/lib/utils";
import { SELF, type CheckResult, type OverallState, type UptimeDay } from "./types";

export const UPTIME_DAYS = 30;

/** Counts per target and Manila day, as the history query returns them. */
export type UptimeRow = { target: string; day: string; total: number; up: number };

/** One target's last `days` Manila days, oldest first; days with no checks have total 0. */
export function uptimeSeries(rows: UptimeRow[], target: string, today: Date, days = UPTIME_DAYS): UptimeDay[] {
  const byDay = new Map(rows.filter((row) => row.target === target).map((row) => [row.day, row]));
  return Array.from({ length: days }, (_, i) => {
    const day = manilaDay(new Date(today.getTime() - (days - 1 - i) * 86_400_000));
    const row = byDay.get(day);
    return { day, total: row?.total ?? 0, up: row?.up ?? 0 };
  });
}

/** Share of checks that were up, 0–100 with one decimal, or null with no checks. */
export function uptimePercent(series: UptimeDay[]): number | null {
  const total = series.reduce((sum, day) => sum + day.total, 0);
  if (total === 0) return null;
  const up = series.reduce((sum, day) => sum + day.up, 0);
  return Math.floor((up / total) * 1000) / 10;
}

/** The bar colour for one day: no data, all up, mostly up, or a real outage. */
export function dayTone(day: UptimeDay): "none" | "up" | "partial" | "down" {
  if (day.total === 0) return "none";
  if (day.up === day.total) return "up";
  return day.up / day.total >= 0.9 ? "partial" : "down";
}

/**
 * The banner. This site being degraded (its database unreachable while it
 * serves built-in content) counts as partial, never as everything down.
 */
export function overallState(results: CheckResult[]): OverallState {
  if (results.length === 0) return "unknown";
  const products = results.filter((r) => r.target !== SELF);
  const failing = results.filter((r) => !r.ok);
  if (failing.length === 0) return "up";
  if (products.length > 0 && products.every((r) => !r.ok)) return "down";
  return "partial";
}
