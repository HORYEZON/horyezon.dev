/**
 * lib/admin/settings.ts — reading and saving the site settings, for the admin.
 *
 * The public site reads settings through the cached getter
 * (lib/content → getSiteSettings). The admin reads them fresh, and saves
 * either the whole document (PUT) or some of its sections (PATCH: Admin →
 * Settings and Admin → Ask Ryan each send only their own, so neither
 * overwrites the other's newer changes). Either way the result is validated
 * by the STRICT schema.
 */
import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { builtInSite } from "@/content/site";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { parseSiteSettings, siteSettingsSchema, type SiteSettings } from "@/lib/content/site";
import type { ContentSource } from "@/lib/content/types";
import { db, requireDb } from "@/lib/db";
import { BadRequestError } from "@/lib/http";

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

const SECTION_NAMES = Object.keys(siteSettingsSchema.shape);

/** Replaces the sections given ({ assistant: {…} }) and keeps the rest as stored. */
export async function patchSettings(input: unknown): Promise<SiteSettings> {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new BadRequestError("Send an object of settings sections.");
  const unknownSections = Object.keys(input).filter((key) => !SECTION_NAMES.includes(key));
  if (unknownSections.length) throw new BadRequestError(`Unknown settings section: ${unknownSections.join(", ")}.`);
  const { settings } = await readSettings();
  const saved = await saveSettings({ ...settings, ...input });
  // The icons are their own routes: redraw them now rather than in 5 minutes.
  if ("logo" in input) for (const path of LOGO_ROUTES) revalidatePath(path);
  return saved;
}

/** Everything drawn from Admin → Logo besides the pages. */
const LOGO_ROUTES = ["/icon", "/apple-icon", "/favicon.ico", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/maskable-512.png", "/opengraph-image"];
