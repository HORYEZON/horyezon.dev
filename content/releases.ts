/**
 * content/releases.ts — the built-in ship log in full: every release in the
 * products' Progress Timelines (content/release-history.json, written by
 * `yarn releases:import`), with the hand-written titles in
 * content/ship-log.ts taking the place of the imported ones for the same
 * version.
 *
 * What the site shows before the database exists, and what `yarn db:seed`
 * loads into it. Server code and the seed only: the admin registry
 * (lib/admin/resources.ts) is also read by client pages, so it keeps the
 * short hand-written list rather than pulling ~400 releases into the browser.
 */
import type { ShipLogEntry } from "@/lib/content/types";
import { compareReleases } from "@/lib/content/release-notes";
import history from "./release-history.json";
import { builtInShipLog } from "./ship-log";

/** One line of content/release-history.json. */
export type HistoryRelease = {
  projectSlug: string;
  version: string;
  shippedAt: string;
  title: string;
  externalId: string;
};

/** A built-in release, with what the seed needs to match it later. */
export type BuiltInRelease = ShipLogEntry & { source: "import"; externalId: string };

const key = (projectSlug: string | null, version: string) => `${projectSlug ?? ""}\u0000${version}`;

function merge(): BuiltInRelease[] {
  const curated = new Map(builtInShipLog.map((entry) => [key(entry.projectSlug, entry.version), entry]));
  const releases: BuiltInRelease[] = (history as HistoryRelease[]).map((release) => {
    const own = curated.get(key(release.projectSlug, release.version));
    curated.delete(key(release.projectSlug, release.version));
    return {
      id: own?.id ?? `release-${release.projectSlug}-${release.version.replace(/\./g, "-")}`,
      projectSlug: release.projectSlug,
      version: release.version,
      title: own?.title ?? release.title,
      body: own?.body ?? "",
      url: own?.url ?? null,
      shippedAt: own?.shippedAt ?? release.shippedAt,
      category: own?.category ?? "",
      published: own?.published ?? true,
      source: "import",
      externalId: release.externalId,
    };
  });
  // A hand-written release the timelines don't have (rare) still shows.
  for (const entry of curated.values()) {
    releases.push({ ...entry, source: "import", externalId: `timeline:${entry.version}` });
  }
  return releases.sort((a, b) => compareReleases(a, b) || a.id.localeCompare(b.id));
}

let all: BuiltInRelease[] | null = null;

/** Every built-in release, newest first. Built once, then reused. */
export function builtInReleases(): BuiltInRelease[] {
  all ??= merge();
  return all;
}
