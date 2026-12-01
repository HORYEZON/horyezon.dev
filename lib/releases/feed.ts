/**
 * lib/releases/feed.ts — reading a product's release notes feed.
 *
 * kalamari.arts, scriptovernovel.music and KStudio each serve their
 * published "What's New" notes at /api/release-notes/all:
 *
 *   { "notes": [{ "id", "title", "body", "category", "version",
 *                 "publishedAt", "updatedAt" }, …] }
 *
 * The sync (lib/releases/sync.ts) copies them into the ship log. What comes
 * back is someone else's server's answer, so it's checked here before it's
 * used: a note that doesn't parse is dropped (and counted), and text is cut
 * to the ship log's own limits.
 *
 * `fetcher` is a parameter so the tests can stand in for the network.
 */
import { z } from "zod";

export const FEED_TIMEOUT_MS = 10_000;
/** Bigger than any real feed (hundreds of short notes); a guard, not a limit anyone meets. */
export const FEED_MAX_BYTES = 5 * 1024 * 1024;
const USER_AGENT = "horyezon-release-sync/1.0 (+https://horyezon.dev/log)";

/** The ship log's own limits (lib/admin/resources.ts). */
export const MAX_TITLE = 240;
export const MAX_BODY = 5000;
export const MAX_CATEGORY = 40;
export const MAX_VERSION = 20;

/** One note, as the ship log will store it. */
export type FeedNote = {
  id: string;
  title: string;
  body: string;
  category: string;
  /** "v7.9", or null when the note names none. */
  version: string | null;
  publishedAt: Date;
  /** When the note last changed, by the product's clock. */
  updatedAt: Date;
};

const isoDate = z
  .string()
  .max(40)
  .transform((value) => new Date(value))
  .refine((date) => !Number.isNaN(date.getTime()));

const rawNote = z.object({
  id: z.string().trim().min(1).max(100),
  title: z.string(),
  body: z.string().nullish(),
  category: z.string().nullish(),
  version: z.string().nullish(),
  publishedAt: isoDate,
  updatedAt: isoDate.nullish(),
});

const clean = (value: string | null | undefined, max: number) => (value ?? "").replace(/\r\n?/g, "\n").trim().slice(0, max);

/** "7.9" and " v7.9 " → "v7.9"; empty → null. */
export function normalizeVersion(value: string | null | undefined): string | null {
  const text = clean(value, MAX_VERSION).replace(/\s+/g, "");
  if (!text) return null;
  return /^\d/.test(text) ? `v${text}`.slice(0, MAX_VERSION) : text;
}

/** The feed's notes that make sense, and how many didn't. */
export function parseFeed(json: unknown): { notes: FeedNote[]; dropped: number } {
  const list = json && typeof json === "object" && Array.isArray((json as { notes?: unknown }).notes) ? (json as { notes: unknown[] }).notes : null;
  if (!list) throw new Error("Not a release notes feed (no \"notes\" list).");
  const notes: FeedNote[] = [];
  let dropped = 0;
  const seen = new Set<string>();
  for (const item of list) {
    const parsed = rawNote.safeParse(item);
    const title = parsed.success ? clean(parsed.data.title, MAX_TITLE).replace(/\s+/g, " ") : "";
    if (!parsed.success || !title || seen.has(parsed.data.id)) {
      dropped++;
      continue;
    }
    seen.add(parsed.data.id);
    notes.push({
      id: parsed.data.id,
      title,
      body: clean(parsed.data.body, MAX_BODY),
      category: clean(parsed.data.category, MAX_CATEGORY),
      version: normalizeVersion(parsed.data.version),
      publishedAt: parsed.data.publishedAt,
      updatedAt: parsed.data.updatedAt ?? parsed.data.publishedAt,
    });
  }
  return { notes, dropped };
}

/** Fetches and parses a feed. Throws a short, readable error when it can't. */
export async function fetchFeed(url: string, fetcher: typeof fetch = fetch): Promise<{ notes: FeedNote[]; dropped: number }> {
  if (!/^https?:\/\//i.test(url)) throw new Error("The feed URL must start with https:// (or http://).");
  let response: Response;
  try {
    response = await fetcher(url, {
      method: "GET",
      redirect: "follow",
      cache: "no-store",
      headers: { accept: "application/json", "user-agent": USER_AGENT },
      signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
    });
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    throw new Error(timedOut ? `Timed out after ${FEED_TIMEOUT_MS / 1000}s` : "No answer (DNS, TLS or connection failed)");
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw new Error(`HTTP ${response.status}`);
  }
  const text = await response.text();
  if (text.length > FEED_MAX_BYTES) throw new Error("The feed is too large.");
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("The feed isn't JSON.");
  }
  return parseFeed(json);
}
