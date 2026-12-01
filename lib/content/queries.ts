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
import { builtInShipLog } from "@/content/ship-log";
import { builtInSite } from "@/content/site";
import { builtInSkills } from "@/content/skills";
import { builtInGear } from "@/content/gear";
import { builtInTestimonials } from "@/content/testimonials";
import { withFallback } from "@/lib/db";
import {
  toExperience,
  toProject,
  toService,
  toShipLogEntry,
  toSkill,
  toGearItem,
  toTestimonial,
} from "./mappers";
import { parseSiteSettings, type SiteSettings } from "./site";
import type { Experience, GearItem, Project, Service, ShipLogEntry, Skill, Testimonial } from "./types";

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

export function loadShipLog(): Promise<ShipLogEntry[]> {
  return withFallback(
    "ship log",
    async (db) => {
      const rows = await db.shipLogEntry.findMany({
        where: VISIBLE,
        orderBy: [{ shippedAt: "desc" }, { createdAt: "desc" }],
        take: 500,
      });
      return rows.map(toShipLogEntry);
    },
    () =>
      builtInShipLog
        .filter((entry) => entry.published)
        .sort((a, b) => b.shippedAt.localeCompare(a.shippedAt))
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
