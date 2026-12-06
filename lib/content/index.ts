/**
 * lib/content/index.ts — what pages import to read content.
 *
 *   const projects = await getProjects();
 *
 * Each getter is cached across requests (Next.js data cache) for 5 minutes and
 * tagged "content". Every admin write calls revalidateTag(CONTENT_TAG), so an
 * edit shows on the site right away rather than after 5 minutes.
 *
 * With no database, the getters return the built-in content (content/*.ts).
 */
import "server-only";
import { unstable_cache } from "next/cache";
import { CACHE_TAGS, CACHE_VERSION } from "@/lib/cache-tags";
import {
  loadExperience,
  loadLatestVersions,
  loadProjectReleases,
  loadProjects,
  loadServices,
  loadShipLog,
  loadSiteSettings,
  loadSkills,
  loadGear,
  loadMarquee,
  loadMerch,
  loadTestimonials,
} from "./queries";
import { groupGear } from "./labels";
import { newerVersion } from "./timeline";
import type { GearItem, Project, ShipLogEntry, Skill } from "./types";

/** The cache tag every content read carries. Revalidate it after any write. */
export const CONTENT_TAG = CACHE_TAGS.content;

/** How long a cached read lives without a write (seconds). */
const REVALIDATE_SECONDS = 300;

function cached<T>(key: string, load: () => Promise<T>): () => Promise<T> {
  return unstable_cache(load, [key, CACHE_VERSION], { tags: [CONTENT_TAG], revalidate: REVALIDATE_SECONDS });
}

/**
 * The projects, each with its newest version (v1.6, the owner: the versions in
 * the home page's `horyezon ps --all` were stale): the newer of its newest
 * release in the ship log (kept up to date from each product by the
 * release-notes sync) and Admin → Projects' own Version (for a release not
 * written up yet). Without either, no version.
 */
async function loadProjectsWithVersions(): Promise<Project[]> {
  const projects = await loadProjects();
  const latest = await loadLatestVersions(projects.map((project) => project.slug)).catch(() => ({}) as Record<string, string>);
  return projects.map((project) => ({ ...project, version: newerVersion(project.version, latest[project.slug] ?? null) }));
}

export const getSiteSettings = cached("site-settings", loadSiteSettings);
export const getProjects = cached("projects", loadProjectsWithVersions);
/** Every release across the products, newest first (up to SHIP_LOG_LIMIT). */
export const getShipLog = cached("ship-log", () => loadShipLog());
export const getExperience = cached("experience", loadExperience);
export const getServices = cached("services", loadServices);
export const getSkills = cached("skills", loadSkills);
export const getTestimonials = cached("testimonials", loadTestimonials);
export const getGear = cached("gear", loadGear);
export const getMarquee = cached("marquee", loadMarquee);
export const getMerch = cached("merch", loadMerch);

/** One project by slug (read from the cached list: no extra query). */
export async function getProject(slug: string): Promise<Project | null> {
  const projects = await getProjects();
  return projects.find((project) => project.slug === slug) ?? null;
}

/** Projects marked "featured", for the home page. All projects if none are. */
export async function getFeaturedProjects(): Promise<Project[]> {
  const projects = await getProjects();
  const featured = projects.filter((project) => project.featured);
  return featured.length > 0 ? featured : projects;
}

/** Every release of one product, newest first (cached per product). */
export function getProjectReleases(projectSlug: string): Promise<ShipLogEntry[]> {
  return unstable_cache(() => loadProjectReleases(projectSlug), ["project-releases", projectSlug, CACHE_VERSION], {
    tags: [CONTENT_TAG],
    revalidate: REVALIDATE_SECONDS,
  })();
}

/** The newest releases, optionally for one project. */
export async function getRecentShipLog(
  limit: number,
  projectSlug?: string
): Promise<ShipLogEntry[]> {
  const entries = projectSlug ? await getProjectReleases(projectSlug) : await getShipLog();
  return entries.slice(0, limit);
}

/** Skills grouped under their headings, groups in first-seen order. */
export async function getSkillGroups(): Promise<Array<{ group: string; skills: Skill[] }>> {
  const skills = await getSkills();
  const groups = new Map<string, Skill[]>();
  for (const skill of skills) {
    groups.set(skill.group, [...(groups.get(skill.group) ?? []), skill]);
  }
  return Array.from(groups, ([group, list]) => ({ group, skills: list }));
}

export type { SiteSettings } from "./site";
export * from "./types";

/** Published gear grouped under its headings (see groupGear). */
export async function getGearGroups(): Promise<Array<{ category: string; items: GearItem[] }>> {
  return groupGear(await getGear());
}
