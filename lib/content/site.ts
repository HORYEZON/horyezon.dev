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
import { SPEED_MAX, SPEED_MIN, THICKNESS_MAX, THICKNESS_MIN } from "@/lib/brand";
import { HERO_CURSORS, HERO_EFFECTS } from "@/lib/hero";
import { builtInSite, renamedDefaults, type RenamedDefault } from "@/content/site";
import { ICON_NAMES } from "@/lib/icons";
import { MAX_MAINTENANCE_MESSAGE_LENGTH, sanitizeMaintenancePages, type MaintenanceSettings } from "@/lib/maintenance";
import { WORK_NAME_MAX, WORK_VERSION_MAX, completeWorkCards, isMediaAddress, type WorkSettings } from "@/lib/work";
import {
  LIVE_CAP_MAX,
  LIVE_CAP_MIN,
  LIVE_SLOW_MAX,
  LIVE_SLOW_MIN,
  LIVE_WORDS_MAX,
  LIVE_WORD_MAX_LENGTH,
  type LiveConfig,
} from "@/lib/museum/live/config";
import { completeDoorStyles } from "@/lib/museum/scene";
import {
  CARD_HEIGHT_MAX,
  CARD_HEIGHT_MIN,
  CARD_SCALE_MAX,
  CARD_SCALE_MIN,
  DOOR_DESCRIPTION_MAX,
  DOOR_MESSAGE_MAX,
  LIGHT_MODES,
  MINIMAP_LABEL_POSITIONS,
  MINIMAP_LABEL_STYLES,
  MINIMAP_MAX_LABEL_LENGTH,
  MINIMAP_MAX_LABEL_SIZE,
  MINIMAP_MAX_LABEL_SPACING,
  MINIMAP_MAX_SIZE,
  MINIMAP_MIN_LABEL_SIZE,
  MINIMAP_MIN_LABEL_SPACING,
  MINIMAP_MIN_SIZE,
  type MinimapConfig,
  type MuseumSettings,
} from "@/lib/museum/settings";
import {
  BUILT_IN_FILTER_IDS,
  CUSTOM_BRIGHTNESS_MAX,
  CUSTOM_BRIGHTNESS_MIN,
  CUSTOM_FILTER_MAX,
  CUSTOM_INTENSITY_MAX,
  CUSTOM_INTENSITY_MIN,
} from "@/lib/museum/visionFilters";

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
  /** The Calling Card (v1.5, as on kalamari.arts): its front, and an optional back. On About, and on the Museum Room's wall. */
  callingCardFront: optionalUrl,
  callingCardBack: optionalUrl,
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
  gear: z.boolean(),
  /** The strip of Admin → Marquee's lines under the header. */
  marquee: z.boolean(),
  /** "1,234 visitors" in the footer. */
  visitorCount: z.boolean(),
  /** "Install the app" in the footer, and the offline-ready service worker. */
  installApp: z.boolean(),
  /** /merch: the saved merch designs (Admin → Merch). */
  merch: z.boolean(),
});

/**
 * Ask Rye (the assistant, ported from KStudio's Docent settings).
 * The provider's keys live in the environment, never here.
 */
const assistantSchema = z.object({
  /** ai: typed questions answered by the AI; faq: saved answers only; off: no assistant. */
  mode: z.enum(["ai", "faq", "off"]),
  name: z.string().trim().min(1, "Give the assistant a name.").max(40),
  greeting: z.string().trim().min(1, "Write a greeting.").max(300),
  /** Facts the assistant may use beyond the site's own content. */
  notes: z.string().trim().max(4000),
  /** The provider's model id, e.g. "openai/gpt-oss-20b" on Groq. */
  model: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[\w@./:-]+$/, "A model id is letters, digits and . / : - _ @ only."),
  /** AI answers per day across the whole site (Manila days). 0 = saved answers only. */
  dailyCap: z.number().int().min(0).max(100_000),
  /** Keep conversations (emails and phone numbers removed) to improve the answers. */
  saveTranscripts: z.boolean(),
  retentionDays: z.number().int().min(1).max(365),
  /** Answered instantly, without the AI, and offered as buttons. Markdown. */
  savedAnswers: z
    .array(z.object({ question: z.string().trim().min(1).max(160), answer: z.string().trim().min(1).max(1500) }))
    .max(12),
});

/** A colour as the admin's pickers write it. */
const hexColor = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "A colour like #7AD6FA.");

const ringStyleSchema = z.object({
  color: hexColor,
  /** Seconds per full turn; 0 = still. Over 10 minutes a turn is invisible anyway. */
  seconds: z.number().min(0).max(600),
  direction: z.enum(["cw", "ccw"]),
  /** Band width, as a multiple of the original's. */
  thickness: z.number().min(THICKNESS_MIN).max(THICKNESS_MAX),
});

/** One place's logo: PlaceStyle in lib/brand.ts. */
const placeStyleSchema = z.object({
  trigger: z.enum(["still", "always", "hover"]),
  /** Multiplies the rings' own speeds in this place. */
  speed: z.number().min(SPEED_MIN).max(SPEED_MAX),
  /** Its own band thickness (both rings), or null for the rings'. */
  thickness: z.number().min(THICKNESS_MIN).max(THICKNESS_MAX).nullable(),
  /** Its own glow, or null for the logo's. */
  glow: z.number().min(0).max(1).nullable(),
});

/** The two-ring logo (Admin → Logo). Shape and meaning: LogoStyle in lib/brand.ts. */
const logoSchema = z.object({
  outer: ringStyleSchema,
  inner: ringStyleSchema,
  glow: z.number().min(0).max(1),
  places: z.object({
    hero: placeStyleSchema,
    header: placeStyleSchema,
    footer: placeStyleSchema,
    admin: placeStyleSchema,
    museum: placeStyleSchema,
    maintenance: placeStyleSchema,
  }),
  iconBackground: hexColor,
  iconShape: z.enum(["rounded", "square", "circle"]),
});

/** The Entrance (Admin → Entrance): what a visitor meets before the home page. */
const entranceSchema = z.object({
  /** off · splash: the animated logo and an Enter button · foyer: a small 3D lobby with one door. */
  mode: z.enum(["off", "splash", "foyer"]),
  /** Once per browser session, on every visit to the home page, or once on a device. */
  frequency: z.enum(["session", "visit", "device"]),
  /** How it gives way to the site. */
  effect: z.enum(["pixels", "fade", "iris", "blinds", "none"]),
  title: z.string().trim().min(1, "Write a title.").max(80),
  subtitle: z.string().trim().max(160),
  button: z.string().trim().min(1, "Name the button.").max(24),
  /** The splash moves on by itself after this many seconds; 0 waits for the button. */
  autoSeconds: z.number().int().min(0).max(30),
  /** The foyer's door sign. */
  doorLabel: z.string().trim().min(1).max(40),
});

/**
 * The home page's first screen: how the name in its headline moves
 * (Admin → Hero, components/home/AnimatedName.tsx). The name, title and
 * pitch themselves are in `person`.
 */
const heroSchema = z.object({
  effect: z.enum(HERO_EFFECTS),
  /** Milliseconds per letter while it types (deleting runs twice as fast). */
  letterMs: z.number().int().min(30).max(400),
  /** Seconds the whole name stays before it goes again. */
  holdSeconds: z.number().min(1).max(30),
  /** Seconds it stays gone before it comes back. */
  gapSeconds: z.number().min(0.2).max(10),
  /** Over and over, or once (then it stays). */
  loop: z.boolean(),
  /** The typing cursor (Typewriter and Retype). */
  cursor: z.enum(HERO_CURSORS),
  /** The same animation on the name at the top of /about. */
  onAbout: z.boolean(),
});

/**
 * Multiplayer in the Museum Room (Admin → Multiplayer). The shape, limits and
 * defaults are lib/museum/live/config.ts's LiveConfig, which the live server
 * shares; the admin route cleans word lists with sanitizeLiveConfig() first,
 * so this only has to hold the line on what's stored.
 */
const wordListSchema = z.array(z.string().trim().min(1).max(LIVE_WORD_MAX_LENGTH)).max(LIVE_WORDS_MAX);
const liveSchema: z.ZodType<LiveConfig> = z.object({
  enabled: z.boolean(),
  chat: z.boolean(),
  bubbles: z.boolean(),
  thirdPerson: z.boolean(),
  cap: z.number().int().min(LIVE_CAP_MIN).max(LIVE_CAP_MAX),
  slowModeSeconds: z.number().int().min(LIVE_SLOW_MIN).max(LIVE_SLOW_MAX),
  useDefaultWords: z.boolean(),
  blockedWords: wordListSchema,
  allowedWords: wordListSchema,
  hideLinks: z.boolean(),
  version: z.number().int().min(0),
});

/**
 * The Museum Room's visitor tools (Admin → Museum Room, v1.3). Shapes and
 * defaults: lib/museum/settings.ts; Filter Vision's custom colours follow
 * kalamari's limits (lib/museum/visionFilters.ts).
 */
const minimapSchema: z.ZodType<MinimapConfig> = z.object({
  enabled: z.boolean(),
  width: z.number().int().min(MINIMAP_MIN_SIZE).max(MINIMAP_MAX_SIZE),
  height: z.number().int().min(MINIMAP_MIN_SIZE).max(MINIMAP_MAX_SIZE),
  playerColor: hexColor,
  doorColor: hexColor,
  activeColor: hexColor,
  peerColor: hexColor,
  roomColor: hexColor,
  labelEnabled: z.boolean(),
  label: z.string().trim().max(MINIMAP_MAX_LABEL_LENGTH),
  labelFont: z.enum(["sans", "mono"]),
  labelStyle: z.enum(MINIMAP_LABEL_STYLES),
  labelSize: z.number().int().min(MINIMAP_MIN_LABEL_SIZE).max(MINIMAP_MAX_LABEL_SIZE),
  labelColor: hexColor,
  labelPosition: z.enum(MINIMAP_LABEL_POSITIONS),
  labelSpacing: z.number().int().min(MINIMAP_MIN_LABEL_SPACING).max(MINIMAP_MAX_LABEL_SPACING),
  labelUppercase: z.boolean(),
});
/** One door's look (Scene editor, v1.5): DoorStyle in lib/museum/settings.ts. */
const doorStyleSchema = z.object({
  color: hexColor.nullable(),
  description: z.string().trim().max(DOOR_DESCRIPTION_MAX).nullable(),
  locked: z.boolean(),
  lockedMessage: z.string().trim().max(DOOR_MESSAGE_MAX),
});
// Input `unknown`: the door styles are completed (completeDoorStyles) before they're checked.
const museumSchema: z.ZodType<MuseumSettings, z.ZodTypeDef, unknown> = z.object({
  tools: z.object({
    map: z.boolean(),
    filters: z.boolean(),
    lightModes: z.boolean(),
    screenshot: z.boolean(),
    share360: z.boolean(),
    jump: z.boolean(),
    gyroscope: z.boolean(),
    gamepad: z.boolean(),
  }),
  filters: z.object({
    enabledBuiltIns: z.array(z.enum(BUILT_IN_FILTER_IDS as [string, ...string[]])),
    custom: z
      .array(
        z.object({
          id: z.string().regex(/^custom-[\w-]{1,40}$/),
          label: z.string().trim().min(1).max(40),
          color: hexColor,
          intensity: z.number().min(CUSTOM_INTENSITY_MIN).max(CUSTOM_INTENSITY_MAX),
          brightness: z.number().min(CUSTOM_BRIGHTNESS_MIN).max(CUSTOM_BRIGHTNESS_MAX),
        })
      )
      .max(CUSTOM_FILTER_MAX),
  }),
  minimap: minimapSchema,
  defaultLight: z.enum(LIGHT_MODES),
  watermarkText: z.string().trim().max(40),
  // By project slug; a style missing a field gets the default for it first.
  doors: z.preprocess(
    completeDoorStyles,
    z.record(z.string().regex(/^[a-z0-9][a-z0-9-]{0,79}$/), doorStyleSchema).refine((doors) => Object.keys(doors).length <= 60, "Too many doors.")
  ),
  callingCard: z.object({
    enabled: z.boolean(),
    angle: z.number().min(0).max(360).nullable(),
    height: z.number().min(CARD_HEIGHT_MIN).max(CARD_HEIGHT_MAX),
    scale: z.number().min(CARD_SCALE_MIN).max(CARD_SCALE_MAX),
  }),
});

/**
 * horyezon.dev's own maintenance mode (Admin → Maintenance, v1.4). Shape,
 * defaults and the page list: lib/maintenance.ts.
 */
const maintenanceSchema: z.ZodType<MaintenanceSettings> = z.object({
  enabled: z.boolean(),
  message: z.string().trim().max(MAX_MAINTENANCE_MESSAGE_LENGTH),
  // Unknown page keys are dropped rather than failing the section: a failed
  // section falls back to its defaults, which would bring every page back up.
  pages: z.array(z.string().max(40)).max(40).transform(sanitizeMaintenancePages),
});

/**
 * The work cards' looks (Admin → Work cards, v1.7): WorkCardStyle in
 * lib/work.ts, by project slug. Input `unknown`: the styles are completed
 * (completeWorkCards) before they're checked.
 */
const media = z.string().trim().max(500).refine(isMediaAddress, "Use a file of this site (/videos/…) or an https:// address.").nullable();
const workSchema: z.ZodType<WorkSettings, z.ZodTypeDef, unknown> = z.object({
  cards: z.preprocess(
    completeWorkCards,
    z
      .record(
        z.string().regex(/^[a-z0-9][a-z0-9-]{0,79}$/),
        z.object({
          video: media,
          poster: media,
          rings: z.tuple([hexColor.nullable(), hexColor.nullable(), hexColor.nullable()]),
          name: z.string().trim().min(1).max(WORK_NAME_MAX).nullable(),
          version: z.string().trim().min(1).max(WORK_VERSION_MAX).nullable(),
        })
      )
      .refine((cards) => Object.keys(cards).length <= 60, "Too many cards.")
  ),
});

const sections = {
  brand: brandSchema,
  person: personSchema,
  availability: availabilitySchema,
  socials: z.array(socialSchema),
  seo: seoSchema,
  home: homeSchema,
  features: featuresSchema,
  assistant: assistantSchema,
  logo: logoSchema,
  entrance: entranceSchema,
  hero: heroSchema,
  live: liveSchema,
  museum: museumSchema,
  maintenance: maintenanceSchema,
  work: workSchema,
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
export type AssistantSettings = z.infer<typeof assistantSchema>;
export type EntranceSettings = z.infer<typeof entranceSchema>;
export type HeroSettings = z.infer<typeof heroSchema>;

type SectionName = keyof typeof sections;

const isPlainObject = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);

/** `value` laid over `fallback`: plain objects field by field (all the way down), anything else (lists included) replaced whole. */
export function mergeOverDefaults(fallback: unknown, value: unknown): unknown {
  if (!isPlainObject(fallback) || !isPlainObject(value)) return value;
  const merged: Record<string, unknown> = { ...fallback };
  for (const [key, inner] of Object.entries(value)) merged[key] = key in fallback ? mergeOverDefaults(fallback[key], inner) : inner;
  return merged;
}

/**
 * A copy of `stored` in which every value that is still an old built-in
 * default (`renamedDefaults` in content/site.ts) shows the current default
 * instead. `stored` itself is never changed.
 */
export function followRenamedDefaults(stored: Record<string, unknown>, renames: ReadonlyArray<RenamedDefault> = renamedDefaults): Record<string, unknown> {
  const copy = structuredClone(stored);
  for (const { path, was, now } of renames) replaceAt(copy, path.split("."), was, now);
  return copy;
}

/** Walks `keys` down from `node` ("*" = every item of a list) and swaps a leaf equal to `was` for `now`. */
function replaceAt(node: unknown, keys: string[], was: RenamedDefault["was"], now: RenamedDefault["now"]): void {
  if (!node || typeof node !== "object") return;
  const container = node as Record<string, unknown>;
  const [key, ...rest] = keys;
  const children = key === "*" ? (Array.isArray(node) ? node.map((_, index) => String(index)) : []) : [key];
  for (const child of children) {
    if (rest.length > 0) replaceAt(container[child], rest, was, now);
    else if (container[child] === was) container[child] = now;
  }
}

/**
 * Reads stored settings without ever throwing: each section is validated on
 * its own, merged over its defaults, and replaced by the defaults if it
 * doesn't validate. Old defaults that were renamed since the seed follow the
 * new ones (followRenamedDefaults above).
 */
export function parseSiteSettings(stored: unknown): SiteSettings {
  const input = stored && typeof stored === "object" && !Array.isArray(stored) ? followRenamedDefaults(stored as Record<string, unknown>) : {};
  const result = {} as Record<SectionName, unknown>;

  for (const name of Object.keys(sections) as SectionName[]) {
    const fallback = builtInSite[name];
    const value = input[name];
    // Objects are merged over their defaults, nested objects too, so a field
    // added later (a new museum tool, a new logo place) is filled in rather
    // than failing the whole section back to its defaults.
    const candidate = value === undefined || value === null ? fallback : mergeOverDefaults(fallback, value);
    const parsed = sections[name].safeParse(candidate);
    if (!parsed.success) {
      console.warn(`[settings] "${name}" didn't validate; using its defaults.`, parsed.error.flatten());
    }
    result[name] = parsed.success ? parsed.data : fallback;
  }
  return result as SiteSettings;
}
