/**
 * lib/content/mappers.ts — database rows → the site's own types.
 *
 * Prisma returns Date objects and loose JSON; the site works with ISO strings
 * and typed values (see lib/content/types.ts for why). Every read from the
 * database passes through one of these, so the rest of the code never sees a
 * Prisma type.
 */
import type {
  Experience as ExperienceRow,
  Project as ProjectRow,
  Service as ServiceRow,
  ShipLogEntry as ShipLogEntryRow,
  Skill as SkillRow,
  GearItem as GearItemRow,
  MarqueeItem as MarqueeItemRow,
  MerchDesign as MerchDesignRow,
  Testimonial as TestimonialRow,
} from "@prisma/client";
import type {
  Experience,
  Metric,
  Project,
  Service,
  ShipLogEntry,
  Skill,
  Testimonial,
  GearItem,
  MarqueeItem,
  MerchDesign,
} from "./types";

const iso = (date: Date | null): string | null => (date ? date.toISOString() : null);

/** Metrics are stored as JSON; anything that isn't { label, value } strings is dropped. */
export function parseMetrics(value: unknown): Metric[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const { label, value: metricValue } = item as Record<string, unknown>;
    return typeof label === "string" && typeof metricValue === "string"
      ? [{ label, value: metricValue }]
      : [];
  });
}

export function toProject(row: ProjectRow): Project {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    tagline: row.tagline,
    summary: row.summary,
    body: row.body,
    architecture: row.architecture,
    role: row.role,
    status: row.status,
    version: row.version,
    startedAt: iso(row.startedAt),
    endedAt: iso(row.endedAt),
    liveUrl: row.liveUrl,
    repoUrl: row.repoUrl,
    docsUrl: row.docsUrl,
    statusUrl: row.statusUrl,
    coverImage: row.coverImage,
    images: row.images,
    accentColor: row.accentColor,
    stack: row.stack,
    highlights: row.highlights,
    metrics: parseMetrics(row.metrics),
    featured: row.featured,
    published: row.published,
    sortOrder: row.sortOrder,
    doorEnabled: row.doorEnabled,
    doorUrl: row.doorUrl,
    releaseNotesUrl: row.releaseNotesUrl,
  };
}

export function toShipLogEntry(row: ShipLogEntryRow): ShipLogEntry {
  return {
    id: row.id,
    projectSlug: row.projectSlug,
    version: row.version,
    title: row.title,
    body: row.body,
    url: row.url,
    shippedAt: row.shippedAt.toISOString(),
    category: row.category,
    published: row.published,
  };
}

export function toExperience(row: ExperienceRow): Experience {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    org: row.org,
    orgUrl: row.orgUrl,
    location: row.location,
    startDate: iso(row.startDate),
    endDate: iso(row.endDate),
    current: row.current,
    summary: row.summary,
    highlights: row.highlights,
    stack: row.stack,
    published: row.published,
    sortOrder: row.sortOrder,
  };
}

export function toService(row: ServiceRow): Service {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    bullets: row.bullets,
    icon: row.icon,
    published: row.published,
    sortOrder: row.sortOrder,
  };
}

export function toSkill(row: SkillRow): Skill {
  return {
    id: row.id,
    name: row.name,
    group: row.group,
    published: row.published,
    sortOrder: row.sortOrder,
  };
}

export function toTestimonial(row: TestimonialRow): Testimonial {
  return {
    id: row.id,
    quote: row.quote,
    author: row.author,
    role: row.role,
    company: row.company,
    avatar: row.avatar,
    url: row.url,
    published: row.published,
    sortOrder: row.sortOrder,
  };
}

export function toGearItem(row: GearItemRow): GearItem {
  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    category: row.category,
    photo: row.photo,
    details: row.details,
    specs: row.specs,
    shopName: row.shopName,
    shopUrl: row.shopUrl,
    affiliate: row.affiliate,
    published: row.published,
    sortOrder: row.sortOrder,
  };
}

export function toMarqueeItem(row: MarqueeItemRow): MarqueeItem {
  return {
    id: row.id,
    text: row.text,
    url: row.url,
    textColor: row.textColor,
    backgroundColor: row.backgroundColor,
    size: row.size,
    speed: row.speed,
    separator: row.separator,
    pauseOnHover: row.pauseOnHover,
    startsAt: iso(row.startsAt),
    endsAt: iso(row.endsAt),
    published: row.published,
    sortOrder: row.sortOrder,
  };
}

export function toMerchDesign(row: MerchDesignRow): MerchDesign {
  return {
    id: row.id,
    name: row.name,
    product: row.product,
    variant: row.variant,
    color: row.color,
    logoStyle: row.logoStyle,
    logoColors: row.logoColors,
    logoColor: row.logoColor,
    logoSize: row.logoSize,
    logoX: row.logoX,
    logoY: row.logoY,
    background: row.background,
    description: row.description,
    published: row.published,
    sortOrder: row.sortOrder,
  };
}
