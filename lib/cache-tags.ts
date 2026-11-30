/**
 * lib/cache-tags.ts — the Next.js data-cache tags, in one place.
 *
 * A read is cached under a tag; a write calls revalidateTag(tag) so the next
 * read is fresh. Keeping the names here means a writer can't misspell the tag
 * its readers use.
 */
/**
 * Part of every cache key: the build's time. The data cache outlives a
 * deploy (in .next/cache locally, and on Vercel), so without this a new
 * deploy could serve what the previous one cached, for example built-in
 * content cached before Neon was connected. A new build starts fresh.
 */
export const CACHE_VERSION = process.env.BUILD_TIME || "dev";

export const CACHE_TAGS = {
  /** Everything in content/ and its database tables, plus site settings. */
  content: "content",
  /** The contact inbox (admin counts). */
  messages: "messages",
  /** Status checks and uptime history. */
  status: "status",
  /** Arcade leaderboards. */
  leaderboard: "leaderboard",
} as const;
