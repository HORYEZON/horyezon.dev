/**
 * lib/content/release-notes.ts — shaping one product's releases for its
 * release notes page (/work/<slug>/releases). No dependencies, so it's
 * tested on its own.
 */
import { compareVersions } from "./timeline";
import type { ShipLogEntry } from "./types";

/**
 * Newest first: by day, then by version, since a busy day ships several
 * (v7.9 above v7.8 on the same day). Ties keep their order (sorts are stable).
 */
export function compareReleases(a: Pick<ShipLogEntry, "shippedAt" | "version">, b: Pick<ShipLogEntry, "shippedAt" | "version">): number {
  return b.shippedAt.localeCompare(a.shippedAt) || compareVersions(b.version, a.version);
}

export type ReleaseYear = { year: string; entries: Array<ShipLogEntry & { anchor: string | null }> };

/**
 * Releases (newest first) grouped by the year they shipped, in the same
 * order. Each version's first entry gets an anchor ("v7.9") so a product
 * can link straight to it: /work/kalamari-arts/releases#v7.9.
 */
export function groupReleasesByYear(entries: ShipLogEntry[]): ReleaseYear[] {
  const years = new Map<string, ReleaseYear["entries"]>();
  const anchored = new Set<string>();
  for (const entry of entries) {
    const year = entry.shippedAt.slice(0, 4);
    const anchor = entry.version && !anchored.has(entry.version) ? entry.version : null;
    if (anchor) anchored.add(anchor);
    years.set(year, [...(years.get(year) ?? []), { ...entry, anchor }]);
  }
  return Array.from(years, ([year, list]) => ({ year, entries: list }));
}

/** The oldest and newest release (by date), for the page's opening line. */
export function releaseSpan(entries: ShipLogEntry[]): { first: ShipLogEntry; latest: ShipLogEntry } | null {
  if (entries.length === 0) return null;
  return { first: entries[entries.length - 1], latest: entries[0] };
}
