/**
 * app/sitemap.ts — /sitemap.xml: every public page, every case study and
 * each product's release notes.
 * Pages whose feature is switched off (Settings) are left out.
 */
import type { MetadataRoute } from "next";
import { getProjectReleases, getProjects, getSiteSettings } from "@/lib/content";
import { env } from "@/lib/env";
import { ALL_PAGES, visibleNav } from "@/lib/site-nav";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [settings, projects] = await Promise.all([getSiteSettings(), getProjects()]);
  const now = new Date();

  const pages = visibleNav(ALL_PAGES, settings.features).map((page) => ({
    url: `${env.siteUrl}${page.href === "/" ? "" : page.href}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: page.href === "/" ? 1 : 0.7,
  }));

  const work = projects.map((project) => ({
    url: `${env.siteUrl}/work/${project.slug}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }));

  // Each product's release notes, once it has any.
  const releaseCounts = await Promise.all(projects.map((project) => getProjectReleases(project.slug).then((list) => list.length)));
  const releases = projects
    .filter((_, i) => releaseCounts[i] > 0)
    .map((project) => ({
      url: `${env.siteUrl}/work/${project.slug}/releases`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.5,
    }));

  return [...pages, ...work, ...releases];
}
