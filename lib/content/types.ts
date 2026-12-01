/**
 * lib/content/types.ts — the shapes the site works with.
 *
 * These are the "domain" types: what pages, the admin, Ask Ryan and the API
 * see. They're deliberately separate from Prisma's generated types:
 *   - the built-in content (content/*.ts) is written in these shapes, so it
 *     needs no database fields it doesn't care about;
 *   - dates are ISO strings, not Date objects, so values survive JSON (the
 *     data cache, server → client props) unchanged.
 * lib/content/mappers.ts turns database rows into these.
 */
import type { MerchDesignSettings } from "@/lib/merch";

export const PROJECT_STATUSES = ["LIVE", "BETA", "BUILDING", "RND", "PLANNING", "ARCHIVED"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const EXPERIENCE_KINDS = ["WORK", "EDUCATION", "CERTIFICATION", "AWARD"] as const;
export type ExperienceKind = (typeof EXPERIENCE_KINDS)[number];

/** A headline number on a case study: { label: "Commits", value: "890+" }. */
export type Metric = { label: string; value: string };

/** ISO 8601 date-time string, e.g. "2026-11-29T00:00:00.000Z". */
export type IsoDate = string;

export type Project = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  summary: string;
  /** Markdown: the case study's overview. */
  body: string;
  /** Markdown: how it's built. */
  architecture: string;
  role: string;
  status: ProjectStatus;
  version: string | null;
  startedAt: IsoDate | null;
  endedAt: IsoDate | null;
  liveUrl: string | null;
  repoUrl: string | null;
  docsUrl: string | null;
  /** What the status page checks. null = liveUrl. */
  statusUrl: string | null;
  coverImage: string | null;
  images: string[];
  accentColor: string;
  stack: string[];
  highlights: string[];
  metrics: Metric[];
  featured: boolean;
  published: boolean;
  sortOrder: number;
  /** Museum Room: show a door for this project. */
  doorEnabled: boolean;
  /** Where the door goes. null = liveUrl; neither = a "Coming soon" door. */
  doorUrl: string | null;
  /**
   * The product's public release notes feed (its /api/release-notes/all): the
   * daily sync copies its notes into the ship log. null = not synced.
   */
  releaseNotesUrl: string | null;
};

export type ShipLogEntry = {
  id: string;
  projectSlug: string | null;
  version: string;
  title: string;
  /** Markdown, optional. */
  body: string;
  url: string | null;
  shippedAt: IsoDate;
  /** The product's own heading for it ("Digital Museum"…), from its release notes. "" = none. */
  category: string;
  published: boolean;
};

export type Experience = {
  id: string;
  kind: ExperienceKind;
  title: string;
  org: string;
  orgUrl: string | null;
  location: string | null;
  startDate: IsoDate | null;
  endDate: IsoDate | null;
  current: boolean;
  summary: string;
  highlights: string[];
  stack: string[];
  published: boolean;
  sortOrder: number;
};

export type Service = {
  id: string;
  title: string;
  summary: string;
  bullets: string[];
  /** A name from lib/icons.ts. */
  icon: string;
  published: boolean;
  sortOrder: number;
};

export type Skill = {
  id: string;
  name: string;
  /** The heading it's listed under. */
  group: string;
  published: boolean;
  sortOrder: number;
};

export type Testimonial = {
  id: string;
  quote: string;
  author: string;
  role: string;
  company: string;
  avatar: string | null;
  url: string | null;
  published: boolean;
  sortOrder: number;
};

export type GearItem = {
  id: string;
  name: string;
  brand: string;
  category: string;
  photo: string | null;
  /** Markdown. */
  details: string;
  specs: string[];
  shopName: string;
  shopUrl: string | null;
  affiliate: boolean;
  published: boolean;
  sortOrder: number;
};

/** Where content came from: the database, or the built-in fallback. */
export type ContentSource = "database" | "built-in";

/** One line of the marquee under the header (Admin → Marquee). */
export type MarqueeItem = {
  id: string;
  text: string;
  url: string | null;
  textColor: string;
  backgroundColor: string;
  /** xs | sm | md | lg (lib/marquee.ts). */
  size: string;
  /** Seconds per loop. */
  speed: number;
  separator: string;
  pauseOnHover: boolean;
  startsAt: IsoDate | null;
  endsAt: IsoDate | null;
  published: boolean;
  sortOrder: number;
};

/** A saved merch design (Admin → Merch): a product with the logo on it. */
export type MerchDesign = MerchDesignSettings & {
  id: string;
  name: string;
  description: string;
  published: boolean;
  sortOrder: number;
};
