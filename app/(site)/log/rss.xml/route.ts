/**
 * GET /log/rss.xml — the ship log as an RSS 2.0 feed.
 *
 * Not under /api, so it isn't in lib/openapi.ts: it's a public document
 * like the sitemap, not part of the API.
 */
import { getProjects, getShipLog, getSiteSettings } from "@/lib/content";
import { env } from "@/lib/env";

export const revalidate = 300;

const escape = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET() {
  const [entries, projects, settings] = await Promise.all([getShipLog(), getProjects(), getSiteSettings()]);
  const names = new Map(projects.map((project) => [project.slug, project.name]));

  const items = entries.slice(0, 100).map((entry) => {
    const product = entry.projectSlug ? (names.get(entry.projectSlug) ?? entry.projectSlug) : settings.brand.shortName;
    const link = entry.url ?? `${env.siteUrl}${entry.projectSlug ? `/work/${entry.projectSlug}` : "/log"}`;
    return [
      "<item>",
      `<title>${escape(`${product} ${entry.version}: ${entry.title}`)}</title>`,
      `<link>${escape(link)}</link>`,
      `<guid isPermaLink="false">${escape(entry.id)}</guid>`,
      `<pubDate>${new Date(entry.shippedAt).toUTCString()}</pubDate>`,
      entry.body ? `<description>${escape(entry.body)}</description>` : "",
      "</item>",
    ].join("");
  });

  const xml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<rss version="2.0"><channel>`,
    `<title>${escape(`${settings.brand.shortName} — Ship log`)}</title>`,
    `<link>${env.siteUrl}/log</link>`,
    `<description>${escape(`Every release across ${settings.brand.company}'s products.`)}</description>`,
    `<language>en</language>`,
    ...items,
    `</channel></rss>`,
  ].join("\n");

  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
