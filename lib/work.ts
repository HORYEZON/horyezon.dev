/**
 * lib/work.ts — how each product's card looks in "Products I've designed,
 * built and run" (Admin → Work cards, v1.7).
 *
 * The owner, 12/05/26: an admin upload of a sample video (a minute at most)
 * per project, or "create ka ng sample videos sa pag navigate ng website";
 * without a video, the drawn ring art, "pero dapat napapalitan yung colors ng
 * circle, project name, project version, at may preview". His pick: I record
 * the samples. So kalamari.arts and scriptovernovel.music start with a
 * ~30-second walk through each live site (public/videos/, recorded with a
 * headless browser), and every card's art can take its own circle colours,
 * name and version.
 *
 * Stored as the `work` section of the site settings, by project slug, so no
 * database change. Plain data, no zod: the cards (server) and the admin's
 * preview (browser) both read it.
 */

/** One card's look. Every field null = as the project has it. */
export type WorkCardStyle = {
  /** A muted, looping clip shown on the card (an R2 upload, or a file in public/videos), at most a minute. */
  video: string | null;
  /** The still behind it until it plays (and instead of it, for visitors who ask for less motion). */
  poster: string | null;
  /** The ring art's three circles, outermost first; null = the project's accent colour. */
  rings: [string | null, string | null, string | null];
  /** The big letters on the art; null = the project's initials. */
  name: string | null;
  /** The version on the art; null = the project's own (its newest release). */
  version: string | null;
};

export type WorkSettings = { cards: Record<string, WorkCardStyle> };

export const DEFAULT_WORK_CARD: WorkCardStyle = { video: null, poster: null, rings: [null, null, null], name: null, version: null };

/** The recorded samples (public/videos/), each a walk through the live site. */
export const SAMPLE_CARDS: Record<string, WorkCardStyle> = {
  "kalamari-arts": { ...DEFAULT_WORK_CARD, video: "/videos/kalamari-arts.webm", poster: "/videos/kalamari-arts.webp" },
  "scriptovernovel-music": { ...DEFAULT_WORK_CARD, video: "/videos/scriptovernovel-music.webm", poster: "/videos/scriptovernovel-music.webp" },
};

export const DEFAULT_WORK_SETTINGS: WorkSettings = { cards: SAMPLE_CARDS };

/** Video limits: the owner's minute, and a size a minute of 720p fits in. */
export const VIDEO_MAX_SECONDS = 60;
export const VIDEO_MAX_BYTES = 60 * 1024 * 1024;
export const WORK_NAME_MAX = 6;
export const WORK_VERSION_MAX = 20;

/** A media address the cards accept: a file of this site's ("/videos/…") or an https URL. */
export function isMediaAddress(value: string): boolean {
  return /^\/[\w\-./]+$/.test(value) || /^https:\/\/[^\s"'<>]+$/.test(value);
}

/** A card's style with any missing field filled in (a field added later), so an older stored one still validates. */
export function completeWorkCards(value: unknown): unknown {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([slug, style]) => [slug, style && typeof style === "object" && !Array.isArray(style) ? { ...DEFAULT_WORK_CARD, ...style } : style])
  );
}

/** Where Admin → Work cards' "Back to the default" goes for a project: its sample, or nothing of its own. */
export function defaultCardFor(slug: string): WorkCardStyle {
  return SAMPLE_CARDS[slug] ?? DEFAULT_WORK_CARD;
}

/** What the art draws for a project: its circles, big letters and caption. */
export function cardArt(project: { slug: string; accentColor: string; version: string | null }, style: WorkCardStyle | undefined, initials: string) {
  const look = style ?? DEFAULT_WORK_CARD;
  const version = look.version ?? project.version;
  return {
    rings: look.rings.map((ring) => ring ?? project.accentColor) as [string, string, string],
    name: look.name ?? initials,
    caption: `${project.slug.toUpperCase()}${version ? ` · ${version}` : ""}`,
  };
}
