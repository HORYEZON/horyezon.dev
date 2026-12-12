/**
 * lib/status/maintenance.ts — whether each product is under maintenance
 * (v1.6), read from the product itself.
 *
 * The owner, 12/05/26: when kalamari.arts, scriptovernovel.music or KStudio is
 * set "under maintenance as global whole page", its door in the Museum Room
 * locks, with the product's message as you come close, and the home page's
 * `horyezon ps --all` says so. His pick: one-way. Each product's own
 * maintenance switch is the truth, and this site only reads it: each product
 * answers GET /api/maintenance/status (added for this in kalamari v7.16, S/N
 * v6.32 and KStudio v1.32):
 *
 *   { enabled, message, pages: [{ key, label, paths }] }
 *
 * `pages` are the pages switched off one by one while the rest of the site is
 * up. A door that leads into one of those locks too.
 *
 * Like the M map's feeds (lib/museum/map.ts): server-side, 4 seconds at most,
 * cached 2 minutes (a slow product delays nothing after the first read), and
 * it never throws: a product that doesn't answer counts as open. Nothing is
 * fetched while `next build` prerenders the pages or with STATUS_CHECKS off.
 */
import "server-only";
import { getProjects } from "@/lib/content";
import { env } from "@/lib/env";
import type { Door } from "@/lib/museum/doors";

/** The products that publish their maintenance, by project slug. */
export const MAINTENANCE_FEED_SOURCES = ["kalamari-arts", "scriptovernovel-music", "kstudio"] as const;
export const MAINTENANCE_FEED_PATH = "/api/maintenance/status";

export type ProductMaintenance = {
  /** The whole site is offline. */
  enabled: boolean;
  /** The product's own words for visitors. */
  message: string;
  /** Pages offline while the rest of the site is up. */
  pages: Array<{ key: string; label: string; paths: string[] }>;
};

const clean = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");
const PATH = /^\/[\w\-./]{0,120}$/;

/** A product's answer, checked: anything malformed is dropped, nothing is trusted to be HTML. Null when it isn't a feed at all. */
export function parseMaintenanceFeed(body: unknown): ProductMaintenance | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const feed = body as { enabled?: unknown; message?: unknown; pages?: unknown };
  if (typeof feed.enabled !== "boolean") return null;
  const pages = (Array.isArray(feed.pages) ? feed.pages : []).slice(0, 30).flatMap((raw) => {
    const page = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
    const key = clean(page.key, 40);
    const paths = (Array.isArray(page.paths) ? page.paths : []).filter((path): path is string => typeof path === "string" && PATH.test(path)).slice(0, 10);
    return key && paths.length ? [{ key, label: clean(page.label, 60) || key, paths }] : [];
  });
  return { enabled: feed.enabled, message: clean(feed.message, 400), pages };
}

/** Whether `href` (a door's destination) is behind the product's maintenance: the whole site, or the page it opens. */
export function maintenanceAt(href: string, base: string, state: ProductMaintenance | undefined): boolean {
  if (!state) return false;
  let url: URL;
  let site: URL;
  try {
    url = new URL(href);
    site = new URL(base);
  } catch {
    return false;
  }
  if (url.host !== site.host) return false;
  if (state.enabled) return true;
  const path = url.pathname.replace(/\/+$/, "") || "/";
  return state.pages.some((page) => page.paths.some((p) => (p === "/" ? path === "/" : path === p || path.startsWith(`${p}/`))));
}

/** What a door says when its product is down for maintenance and the product gave no words. */
export const MAINTENANCE_FALLBACK = "Under maintenance. Please check back shortly.";

/**
 * The doors with their products' maintenance applied: a door that leads into
 * a product's maintenance locks, with the product's own message. A lock the
 * owner set in the Scene editor stays theirs.
 */
export function withMaintenance(doors: Door[], states: Record<string, ProductMaintenance & { base: string }>): Door[] {
  return doors.map((door) => {
    const state = states[door.slug];
    if (door.locked || !state || !maintenanceAt(door.href, state.base, state)) return door;
    return { ...door, locked: true, maintenance: true, lockedMessage: state.message || MAINTENANCE_FALLBACK };
  });
}

/** Each product's maintenance, by project slug (a product that didn't answer is left out). */
export async function getProductMaintenance(): Promise<Record<string, ProductMaintenance & { base: string }>> {
  if (env.building || !env.statusChecks) return {};
  const projects = await getProjects();
  const entries = await Promise.all(
    MAINTENANCE_FEED_SOURCES.map(async (slug) => {
      const base = projects.find((project) => project.slug === slug)?.liveUrl?.replace(/\/+$/, "");
      if (!base) return null;
      try {
        const response = await fetch(`${base}${MAINTENANCE_FEED_PATH}`, {
          headers: { accept: "application/json" },
          signal: AbortSignal.timeout(4000),
          next: { revalidate: 120 },
        });
        if (!response.ok) return null;
        const state = parseMaintenanceFeed(await response.json());
        return state ? ([slug, { ...state, base }] as const) : null;
      } catch {
        return null;
      }
    })
  );
  return Object.fromEntries(entries.filter((entry) => entry !== null));
}
