/**
 * lib/content/queries.ts — reads the public content, uncached.
 *
 * Each loader asks the database for what's PUBLISHED and NOT DELETED, and
 * falls back to the built-in content in content/*.ts when there is no
 * database or the query fails (lib/db.ts → withFallback).
 *
 * Pages don't call these directly: they use the cached versions in
 * lib/content/index.ts. These are kept separate so tests can call them
 * without Next.js's cache.
 */
import "server-only";
import { builtInExperience } from "@/content/experience";
import { builtInProjects } from "@/content/projects";
import { builtInServices } from "@/content/services";
import { builtInReleases } from "@/content/releases";
import { builtInSite } from "@/content/site";
import { builtInSkills } from "@/content/skills";
import { builtInGear } from "@/content/gear";
import { builtInMarquee } from "@/content/marquee";
import { builtInMerch } from "@/content/merch";
import { builtInTestimonials } from "@/content/testimonials";
import { withFallback } from "@/lib/db";
import {
  toExperience,
  toProject,
  toService,
  toShipLogEntry,
  toSkill,
  toGearItem,
  toMarqueeItem,
  toMerchDesign,
  toTestimonial,
} from "./mappers";
import { compareReleases } from "./release-notes";
import { parseSiteSettings, type SiteSettings } from "./site";
import type { Experience, GearItem, MarqueeItem, MerchDesign, Project, Service, ShipLogEntry, Skill, Testimonial } from "./types";

/** A ceiling for the whole ship log (all products; /log pages through it). */
export const SHIP_LOG_LIMIT = 5000;
/** A ceiling for one product's history (kalamari.arts has about 200). */
export const PROJECT_RELEASES_LIMIT = 2000;

/** What the public may see: published and not in the Trash. */
const VISIBLE = { published: true, deletedAt: null } as const;

/** Built-in lists get the same filter and order as the database queries. */
function visibleSorted<T extends { published: boolean; sortOrder: number }>(items: T[]): T[] {
  return items.filter((item) => item.published).sort((a, b) => a.sortOrder - b.sortOrder);
}

export function loadSiteSettings(): Promise<SiteSettings> {
  return withFallback(
    "site settings",
    async (db) => {
      const row = await db.siteSettings.findUnique({ where: { id: "site" } });
      // No row yet (not seeded) → every section takes its default.
      return parseSiteSettings(row?.data ?? {});
    },
    () => builtInSite
  );
}

export function loadProjects(): Promise<Project[]> {
  return withFallback(
    "projects",
    async (db) => {
      const rows = await db.project.findMany({
        where: VISIBLE,
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      });
      return rows.map(toProject);
    },
    () => visibleSorted(builtInProjects)
  );
}

/** Newest day first; compareReleases then puts each day in version order. */
const RELEASE_ORDER = [{ shippedAt: "desc" }, { createdAt: "desc" }] as const;

/** Built-in releases as the public sees them (published), already newest first. */
function builtInPublished(projectSlug?: string): ShipLogEntry[] {
  return builtInReleases()
    .filter((entry) => entry.published && (!projectSlug || entry.projectSlug === projectSlug))
    .map((entry) => ({
      id: entry.id,
      projectSlug: entry.projectSlug,
      version: entry.version,
      title: entry.title,
      body: entry.body,
      url: entry.url,
      shippedAt: entry.shippedAt,
      category: entry.category,
      published: entry.published,
    }));
}

/**
 * Every release across the products, newest first: /log pages through it,
 * and the home page, the RSS feed and Ask Rye take the newest few. One
 * product's history alone is loadProjectReleases.
 */
export function loadShipLog(limit = SHIP_LOG_LIMIT): Promise<ShipLogEntry[]> {
  return withFallback(
    "ship log",
    async (db) => {
      // A few extra, so a busy last day is complete before it's put in version order.
      const rows = await db.shipLogEntry.findMany({ where: VISIBLE, orderBy: [...RELEASE_ORDER], take: limit + 25 });
      // (Below the ceiling, that's simply everything.)
      return rows.map(toShipLogEntry).sort(compareReleases).slice(0, limit);
    },
    () => builtInPublished().slice(0, limit)
  );
}

/** Every release of one product, newest first: its case study and /work/<slug>/releases. */
export function loadProjectReleases(projectSlug: string): Promise<ShipLogEntry[]> {
  return withFallback(
    "project releases",
    async (db) => {
      const rows = await db.shipLogEntry.findMany({
        where: { ...VISIBLE, projectSlug },
        orderBy: [...RELEASE_ORDER],
        take: PROJECT_RELEASES_LIMIT,
      });
      return rows.map(toShipLogEntry).sort(compareReleases);
    },
    () => builtInPublished(projectSlug).slice(0, PROJECT_RELEASES_LIMIT)
  );
}

/**
 * Each product's newest release version (v1.6): the newest entry with a
 * version in the ship log, which the release-notes sync keeps up to date from
 * each product (lib/releases/sync.ts). One small query for every product: the
 * newest few hundred versioned entries, then per product the first by day and
 * version (compareReleases), so two releases on one day pick the higher.
 */
export function loadLatestVersions(slugs: string[]): Promise<Record<string, string>> {
  const pick = (entries: Array<Pick<ShipLogEntry, "projectSlug" | "version" | "shippedAt">>) => {
    const newest: Record<string, string> = {};
    for (const entry of [...entries].sort(compareReleases)) {
      if (entry.projectSlug && entry.version && !newest[entry.projectSlug]) newest[entry.projectSlug] = entry.version;
    }
    return newest;
  };
  return withFallback(
    "latest versions",
    async (db) => {
      const rows = await db.shipLogEntry.findMany({
        where: { ...VISIBLE, version: { not: "" }, projectSlug: { in: slugs } },
        orderBy: [...RELEASE_ORDER],
        take: 400,
        select: { projectSlug: true, version: true, shippedAt: true },
      });
      return pick(rows.map((row) => ({ projectSlug: row.projectSlug, version: row.version, shippedAt: row.shippedAt.toISOString() })));
    },
    () => pick(builtInPublished().filter((entry) => entry.projectSlug && slugs.includes(entry.projectSlug)))
  );
}

export function loadExperience(): Promise<Experience[]> {
  return withFallback(
    "experience",
    async (db) => {
      const rows = await db.experience.findMany({ where: VISIBLE, orderBy: [{ sortOrder: "asc" }] });
      return rows.map(toExperience);
    },
    () => visibleSorted(builtInExperience)
  );
}

export function loadServices(): Promise<Service[]> {
  return withFallback(
    "services",
    async (db) => {
      const rows = await db.service.findMany({ where: VISIBLE, orderBy: [{ sortOrder: "asc" }] });
      return rows.map(toService);
    },
    () => visibleSorted(builtInServices)
  );
}

export function loadSkills(): Promise<Skill[]> {
  return withFallback(
    "skills",
    async (db) => {
      const rows = await db.skill.findMany({
        where: VISIBLE,
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      });
      return rows.map(toSkill);
    },
    () => visibleSorted(builtInSkills)
  );
}

export function loadGear(): Promise<GearItem[]> {
  return withFallback(
    "gear",
    async (db) => {
      const rows = await db.gearItem.findMany({ where: VISIBLE, orderBy: [{ sortOrder: "asc" }] });
      return rows.map(toGearItem);
    },
    () => visibleSorted(builtInGear)
  );
}

export function loadTestimonials(): Promise<Testimonial[]> {
  return withFallback(
    "testimonials",
    async (db) => {
      const rows = await db.testimonial.findMany({ where: VISIBLE, orderBy: [{ sortOrder: "asc" }] });
      return rows.map(toTestimonial);
    },
    () => visibleSorted(builtInTestimonials)
  );
}

/** The marquee's published lines, in order. Whether each is showing today is decided where it's drawn. */
export function loadMarquee(): Promise<MarqueeItem[]> {
  return withFallback(
    "marquee",
    async (db) => {
      const rows = await db.marqueeItem.findMany({ where: VISIBLE, orderBy: [{ sortOrder: "asc" }] });
      return rows.map(toMarqueeItem);
    },
    () => visibleSorted(builtInMarquee)
  );
}

/** Published merch designs, in order (/merch). */
export function loadMerch(): Promise<MerchDesign[]> {
  return withFallback(
    "merch",
    async (db) => {
      const rows = await db.merchDesign.findMany({ where: VISIBLE, orderBy: [{ sortOrder: "asc" }] });
      return rows.map(toMerchDesign);
    },
    () => visibleSorted(builtInMerch)
  );
}
