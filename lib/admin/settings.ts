/**
 * lib/admin/settings.ts — reading and saving the site settings, for the admin.
 *
 * The public site reads settings through the cached getter
 * (lib/content → getSiteSettings). The admin reads them fresh, and saves the
 * whole document at once, validated by the STRICT schema.
 */
import "server-only";
import { revalidateTag } from "next/cache";
import { builtInSite } from "@/content/site";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { parseSiteSettings, siteSettingsSchema, type SiteSettings } from "@/lib/content/site";
import type { ContentSource } from "@/lib/content/types";
import { db, requireDb } from "@/lib/db";

export async function readSettings(): Promise<{ settings: SiteSettings; source: ContentSource }> {
  if (!db) return { settings: builtInSite, source: "built-in" };
  const row = await db.siteSettings.findUnique({ where: { id: "site" } });
  return { settings: parseSiteSettings(row?.data ?? {}), source: "database" };
}

export async function saveSettings(input: unknown): Promise<SiteSettings> {
  const settings = siteSettingsSchema.parse(input);
  await requireDb().siteSettings.upsert({
    where: { id: "site" },
    create: { id: "site", data: settings },
    update: { data: settings },
  });
  revalidateTag(CACHE_TAGS.content);
  return settings;
}
