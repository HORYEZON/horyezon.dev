/**
 * lib/content/site.ts — the site settings: their shape, validation and defaults.
 *
 * Site settings are one JSON document (the SiteSettings row in the database,
 * edited in Admin → Settings). The defaults, i.e. what the site shows before
 * anything is saved, are the values in content/site.ts.
 *
 * Two ways to validate:
 *   siteSettingsSchema.parse(input)  STRICT: every section required. The
 *                                    admin's Save uses it; bad input is
 *                                    rejected with field errors.
 *   parseSiteSettings(stored)        TOLERANT: for reading what's stored.
 *                                    Missing sections and fields take their
 *                                    defaults from content/site.ts, and a
 *                                    section that no longer validates (after a
 *                                    schema change) falls back to its defaults
 *                                    instead of breaking the site.
 */
import { z } from "zod";
import { builtInSite } from "@/content/site";
import { ICON_NAMES } from "@/lib/icons";

const url = z.string().trim().url("Must be a full URL, starting with https://");
const optionalUrl = url.nullable().or(z.literal("").transform(() => null));
const optionalEmail = z
  .string()
  .trim()
  .email("Must be an email address")
  .nullable()
  .or(z.literal("").transform(() => null));

const brandSchema = z.object({
  /** "Horyezon Indie Solutions Inc." */
  company: z.string().trim().min(1),
  /** "Horyezon": the header wordmark. */
  shortName: z.string().trim().min(1),
});

const personSchema = z.object({
  name: z.string().trim().min(1),
  /** The short form used in running text: "Ryan Briz". */
  knownAs: z.string().trim().min(1),
  title: z.string().trim().min(1),
  /** One or two sentences under the name on the home page. */
  pitch: z.string().trim().min(1),
  location: z.string().trim(),
  /** Markdown, for the About page. */
  bio: z.string(),
  photo: optionalUrl,
  /** Public contact email. null hides it (the contact form still works). */
  email: optionalEmail,
  resumeUrl: optionalUrl,
});

const availabilitySchema = z.object({
  status: z.enum(["open", "limited", "closed"]),
  /** Shown beside the dot: "Available for new projects". */
  note: z.string().trim().min(1),
});

const socialSchema = z.object({
  label: z.string().trim().min(1),
  url,
  icon: z.enum(ICON_NAMES),
});

const seoSchema = z.object({
  title: z.string().trim().min(1),
  description: z.string().trim().min(1).max(300),
  keywords: z.array(z.string().trim().min(1)),
});

/** Which home-page sections show (each also hides itself when it has nothing). */
const homeSchema = z.object({
  showServices: z.boolean(),
  showShipLog: z.boolean(),
  showStack: z.boolean(),
  showExperience: z.boolean(),
  showTestimonials: z.boolean(),
});

/** Whole features: off hides the page and its links everywhere. */
const featuresSchema = z.object({
  museum: z.boolean(),
  arcade: z.boolean(),
  assistant: z.boolean(),
  status: z.boolean(),
});

const sections = {
  brand: brandSchema,
  person: personSchema,
  availability: availabilitySchema,
  socials: z.array(socialSchema),
  seo: seoSchema,
  home: homeSchema,
  features: featuresSchema,
} as const;

/**
 * STRICT: every section required. The defaults are NOT attached here on
 * purpose: content/site.ts is typed by this schema, so referencing it from
 * the schema would make the type circular. parseSiteSettings() applies them.
 */
export const siteSettingsSchema = z.object(sections);

export type SiteSettings = z.infer<typeof siteSettingsSchema>;
export type SiteSocial = z.infer<typeof socialSchema>;
export type Availability = z.infer<typeof availabilitySchema>;

type SectionName = keyof typeof sections;

/**
 * Reads stored settings without ever throwing: each section is validated on
 * its own, merged over its defaults, and replaced by the defaults if it
 * doesn't validate.
 */
export function parseSiteSettings(stored: unknown): SiteSettings {
  const input = stored && typeof stored === "object" ? (stored as Record<string, unknown>) : {};
  const result = {} as Record<SectionName, unknown>;

  for (const name of Object.keys(sections) as SectionName[]) {
    const fallback = builtInSite[name];
    const value = input[name];
    // Objects are merged over their defaults so a field added later is filled in.
    const candidate =
      value && typeof value === "object" && !Array.isArray(value) && !Array.isArray(fallback)
        ? { ...(fallback as object), ...(value as object) }
        : (value ?? fallback);
    const parsed = sections[name].safeParse(candidate);
    if (!parsed.success) {
      console.warn(`[settings] "${name}" didn't validate; using its defaults.`, parsed.error.flatten());
    }
    result[name] = parsed.success ? parsed.data : fallback;
  }
  return result as SiteSettings;
}
