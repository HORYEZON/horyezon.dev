/**
 * app/sitemap.ts — /sitemap.xml: every public page and every case study.
 * Pages whose feature is switched off (Settings) are left out.
 */
import type { MetadataRoute } from "next";
import { getProjects, getSiteSettings } from "@/lib/content";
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

  return [...pages, ...work];
}
