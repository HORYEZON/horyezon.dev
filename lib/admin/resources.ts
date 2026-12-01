/**
 * lib/admin/resources.ts — every content type the admin edits, described once.
 *
 * From these descriptions the admin builds, with no per-type code:
 *   - the list page and the edit form (components/admin/ResourceTable, ResourceForm);
 *   - input validation (lib/admin/schema.ts);
 *   - the REST routes under /api/admin/<key> (app/api/admin/[resource]/…);
 *   - their OpenAPI docs (lib/admin/openapi.ts).
 *
 * To add a field: add the column to prisma/schema.prisma, add it to the
 * resource here, and give it a default in content/ (the built-in content).
 *
 * Kept free of server-only imports, so client components can read the field
 * lists too.
 */
import { builtInExperience } from "@/content/experience";
import { builtInGear } from "@/content/gear";
import { builtInMarquee } from "@/content/marquee";
import { builtInMerch } from "@/content/merch";
import { builtInProjects } from "@/content/projects";
import { builtInServices } from "@/content/services";
import { builtInShipLog } from "@/content/ship-log";
import { builtInSkills } from "@/content/skills";
import { builtInTestimonials } from "@/content/testimonials";
import { EXPERIENCE_KIND_LABEL, GEAR_CATEGORIES, PROJECT_STATUS_META } from "@/lib/content/labels";
import { GAMES } from "@/lib/games/catalog";
import { EXPERIENCE_KINDS, PROJECT_STATUSES } from "@/lib/content/types";
import { ICON_NAMES } from "@/lib/icons";
import { MARQUEE_MAX_SPEED, MARQUEE_MIN_SPEED, MARQUEE_SEPARATORS, MARQUEE_SIZES } from "@/lib/marquee";
import { LOGO_COLOR_MODES, LOGO_STYLES, MERCH, MERCH_PRODUCTS } from "@/lib/merch";

export type FieldType =
  | "text"
  | "textarea"
  | "markdown"
  | "url"
  | "email"
  | "number"
  | "boolean"
  | "select"
  | "date"
  | "tags"
  | "list"
  | "image"
  | "images"
  | "color"
  | "metrics"
  | "slug"
  | "icon"
  | "project"
  /** Read-only: a JSON object of facts (an arcade round's details and review). */
  | "details";

export type Field = {
  /** The database column. */
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  /** Empty saves as null (the column is optional) instead of "". */
  nullable?: boolean;
  /** Shown under the field. */
  help?: string;
  placeholder?: string;
  /** For "select". */
  options?: ReadonlyArray<{ value: string; label: string }>;
  /** For "slug": the field it's suggested from. */
  from?: string;
  /** Takes half the form's width on wide screens. */
  half?: boolean;
  /** Shown but never written (e.g. a visitor's message). */
  readOnly?: boolean;
  /** Longest allowed text, or the largest number. */
  max?: number;
  /** The smallest number (type "number"). */
  min?: number;
};

export type ModelName =
  | "project"
  | "shipLogEntry"
  | "experience"
  | "service"
  | "skill"
  | "testimonial"
  | "gearItem"
  | "marqueeItem"
  | "merchDesign"
  | "message"
  | "gameScore";

export type ResourceDef = {
  /** URL segment: /admin/<key>, /api/admin/<key>. */
  key: string;
  model: ModelName;
  label: string;
  singular: string;
  description: string;
  /** Form sections, in order: [heading, field names]. */
  sections: Array<[heading: string, fields: string[]]>;
  fields: Field[];
  /** Field names shown as list columns (the first is the row's title). */
  columns: string[];
  orderBy: Array<Record<string, "asc" | "desc">>;
  /** Has sortOrder: the list shows ↑ ↓. */
  sortable: boolean;
  /** Has published: the list shows a switch. */
  publishable: boolean;
  /** The admin can add new ones (messages only arrive from the site). */
  creatable: boolean;
  /** Fields the list's search box looks in. */
  search: string[];
  /** Built-in content: what the list shows (read-only) without a database. */
  builtIn: () => Array<Record<string, unknown> & { id: string }>;
  /** Where the public site shows a row, if anywhere. */
  publicHref?: (row: Record<string, unknown>) => string | null;
  /** A long list: pages of 5, 10 or 20, and a From–To filter on this date field. */
  paging?: { dateField: string; noun: [singular: string, plural: string] };
};

const statusOptions = PROJECT_STATUSES.map((value) => ({ value, label: PROJECT_STATUS_META[value].label }));
const kindOptions = EXPERIENCE_KINDS.map((value) => ({ value, label: EXPERIENCE_KIND_LABEL[value] }));
const iconOptions = ICON_NAMES.map((value) => ({ value, label: value }));
const releaseSourceOptions = [
  { value: "manual", label: "Written here" },
  { value: "import", label: "Imported (timeline)" },
  { value: "sync", label: "Synced (release notes)" },
];
const published: Field = { name: "published", label: "Published", type: "boolean", help: "Off keeps it as a draft: saved, but not on the site." };

export const RESOURCES: ResourceDef[] = [
  {
    key: "projects",
    model: "project",
    label: "Projects",
    singular: "Project",
    description: "The products: cards, case studies, the status page and the Museum Room's doors.",
    sections: [
      ["Basics", ["name", "slug", "tagline", "summary", "role", "status", "version", "startedAt", "endedAt", "featured", "published"]],
      ["Case study", ["body", "highlights", "architecture", "metrics", "stack"]],
      ["Links", ["liveUrl", "repoUrl", "docsUrl", "statusUrl"]],
      ["Look", ["accentColor", "coverImage", "images"]],
      ["Museum Room door", ["doorEnabled", "doorUrl"]],
      ["Release notes", ["releaseNotesUrl", "releaseNotesSyncedAt"]],
    ],
    fields: [
      { name: "name", label: "Name", type: "text", required: true, max: 120 },
      { name: "slug", label: "Slug", type: "slug", required: true, from: "name", help: "The address: /work/<slug>. Lowercase letters, numbers and dashes." },
      { name: "tagline", label: "Tagline", type: "text", max: 200, help: "One line, shown on cards." },
      { name: "summary", label: "Summary", type: "textarea", max: 600, help: "Two or three sentences: the case study's opening and the page's description." },
      { name: "role", label: "Your role", type: "text", max: 160, placeholder: "Solo: product, design, engineering" },
      { name: "status", label: "Status", type: "select", options: statusOptions, required: true, half: true },
      { name: "version", label: "Current version", type: "text", nullable: true, max: 20, half: true, placeholder: "v1.0" },
      { name: "startedAt", label: "Started", type: "date", nullable: true, half: true },
      { name: "endedAt", label: "Ended", type: "date", nullable: true, half: true, help: "Empty while it's ongoing." },
      { name: "featured", label: "Featured on the home page", type: "boolean" },
      published,
      { name: "body", label: "Overview", type: "markdown", max: 20000, help: "Markdown: **bold**, *italic*, lists, [links](https://…), # headings." },
      { name: "highlights", label: "Highlights", type: "list", help: "One per line." },
      { name: "architecture", label: "How it's built", type: "markdown", max: 20000 },
      { name: "metrics", label: "Headline numbers", type: "metrics", help: "Up to 8, e.g. Commits · 890+." },
      { name: "stack", label: "Stack", type: "tags", help: "Press Enter after each one." },
      { name: "liveUrl", label: "Live site", type: "url", nullable: true },
      { name: "repoUrl", label: "Source code", type: "url", nullable: true, help: "Only if the repository is public." },
      { name: "docsUrl", label: "Docs", type: "url", nullable: true },
      { name: "statusUrl", label: "Status check URL", type: "url", nullable: true, help: "What /status checks. Empty = the live site." },
      { name: "accentColor", label: "Accent colour", type: "color", required: true, half: true },
      { name: "coverImage", label: "Cover image", type: "image", nullable: true, help: "16:10 works best. Without one, a cover is drawn from the accent colour." },
      { name: "images", label: "Gallery", type: "images" },
      { name: "doorEnabled", label: "Has a door in the Museum Room", type: "boolean" },
      { name: "doorUrl", label: "Door leads to", type: "url", nullable: true, help: "Empty = the live site. No live site = a “Coming soon” door to the case study." },
      {
        name: "releaseNotesUrl",
        label: "Release notes feed",
        type: "url",
        nullable: true,
        help: "The product's /api/release-notes/all. Every day its published “What's New” notes are copied into the Ship log, and /work/<slug>/releases lists them all. Empty = no copies.",
      },
      {
        name: "releaseNotesSyncedAt",
        label: "Synced up to",
        type: "date",
        nullable: true,
        help: "The newest note copied so far; the next sync takes only notes changed after it. Clear it to copy every note again (a note you deleted for good comes back).",
      },
    ],
    columns: ["name", "status", "version", "featured"],
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    sortable: true,
    publishable: true,
    creatable: true,
    search: ["name", "slug", "tagline"],
    builtIn: () => builtInProjects,
    publicHref: (row) => `/work/${String(row.slug)}`,
  },
  {
    key: "ship-log",
    model: "shipLogEntry",
    label: "Ship log",
    singular: "Release",
    description: "Releases across the products: the home page, /log, the RSS feed, each case study and its release notes page. The products' published notes are copied here every day.",
    sections: [
      ["Release", ["projectSlug", "version", "shippedAt", "category", "title", "body", "url", "published"]],
      ["Where it came from", ["source", "customized"]],
    ],
    fields: [
      { name: "projectSlug", label: "Product", type: "project", nullable: true, half: true },
      { name: "version", label: "Version", type: "text", max: 20, half: true, placeholder: "v7.9" },
      { name: "shippedAt", label: "Shipped on", type: "date", required: true, half: true },
      { name: "category", label: "Part of the product", type: "text", max: 40, half: true, placeholder: "Digital Museum", help: "Optional. Synced notes bring their own." },
      { name: "title", label: "What shipped", type: "text", required: true, max: 240 },
      { name: "body", label: "Details", type: "markdown", max: 5000, help: "Optional." },
      { name: "url", label: "Link", type: "url", nullable: true, help: "Optional: release notes, a PR, a post." },
      published,
      { name: "source", label: "Came from", type: "select", options: releaseSourceOptions, readOnly: true, half: true },
      {
        name: "customized",
        label: "Keep my edits",
        type: "boolean",
        help: "On: the daily sync leaves this release alone. Turns on by itself when you change an imported or synced release; switch it off (and change nothing else) to let the product's note update it again.",
      },
    ],
    columns: ["title", "projectSlug", "version", "shippedAt", "source"],
    orderBy: [{ shippedAt: "desc" }, { createdAt: "desc" }],
    sortable: false,
    publishable: true,
    creatable: true,
    search: ["title", "version", "projectSlug", "category"],
    // The hand-written list only: the full history (content/releases.ts) is
    // swapped in on the server (lib/admin/data.ts), not shipped to the browser.
    builtIn: () => builtInShipLog,
    publicHref: (row) => (row.projectSlug ? `/work/${String(row.projectSlug)}/releases` : "/log"),
    paging: { dateField: "shippedAt", noun: ["release", "releases"] },
  },
  {
    key: "experience",
    model: "experience",
    label: "Experience",
    singular: "Entry",
    description: "Work, education, certifications and awards: /about and the home page.",
    sections: [
      ["Role", ["kind", "title", "org", "orgUrl", "location", "startDate", "endDate", "current", "published"]],
      ["Details", ["summary", "highlights", "stack"]],
    ],
    fields: [
      { name: "kind", label: "Kind", type: "select", options: kindOptions, required: true, half: true },
      { name: "title", label: "Title", type: "text", required: true, max: 160, placeholder: "Senior Full-Stack Engineer" },
      { name: "org", label: "Organisation", type: "text", required: true, max: 160 },
      { name: "orgUrl", label: "Organisation's website", type: "url", nullable: true },
      { name: "location", label: "Location", type: "text", nullable: true, max: 120 },
      { name: "startDate", label: "From", type: "date", nullable: true, half: true },
      { name: "endDate", label: "To", type: "date", nullable: true, half: true },
      { name: "current", label: "Still here", type: "boolean", help: "Shows “Present” instead of an end date." },
      published,
      { name: "summary", label: "Summary", type: "textarea", max: 1000 },
      { name: "highlights", label: "Highlights", type: "list", help: "One per line." },
      { name: "stack", label: "Stack", type: "tags" },
    ],
    columns: ["title", "org", "kind", "startDate"],
    orderBy: [{ sortOrder: "asc" }],
    sortable: true,
    publishable: true,
    creatable: true,
    search: ["title", "org"],
    builtIn: () => builtInExperience,
    publicHref: () => "/about",
  },
  {
    key: "services",
    model: "service",
    label: "Services",
    singular: "Service",
    description: "What Horyezon builds, on the home page.",
    sections: [["Service", ["title", "icon", "summary", "bullets", "published"]]],
    fields: [
      { name: "title", label: "Title", type: "text", required: true, max: 80 },
      { name: "icon", label: "Icon", type: "icon", options: iconOptions, required: true, half: true },
      { name: "summary", label: "Summary", type: "textarea", max: 400 },
      { name: "bullets", label: "Bullets", type: "list", help: "One per line, short." },
      published,
    ],
    columns: ["title", "icon"],
    orderBy: [{ sortOrder: "asc" }],
    sortable: true,
    publishable: true,
    creatable: true,
    search: ["title", "summary"],
    builtIn: () => builtInServices,
    publicHref: () => "/#services",
  },
  {
    key: "skills",
    model: "skill",
    label: "Skills",
    singular: "Skill",
    description: "The stack, grouped under headings, on the home and About pages.",
    sections: [["Skill", ["name", "group", "published"]]],
    fields: [
      { name: "name", label: "Name", type: "text", required: true, max: 80 },
      { name: "group", label: "Group", type: "text", required: true, max: 60, help: "The heading it's listed under, e.g. “DevOps & cloud”. Same spelling = same group." },
      published,
    ],
    columns: ["name", "group"],
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    sortable: true,
    publishable: true,
    creatable: true,
    search: ["name", "group"],
    builtIn: () => builtInSkills,
    publicHref: () => "/about#stack",
  },
  {
    key: "testimonials",
    model: "testimonial",
    label: "Testimonials",
    singular: "Testimonial",
    description: "Quotes from clients and colleagues. The home section appears once one is published.",
    sections: [["Testimonial", ["quote", "author", "role", "company", "avatar", "url", "published"]]],
    fields: [
      { name: "quote", label: "Quote", type: "textarea", required: true, max: 800 },
      { name: "author", label: "Name", type: "text", required: true, max: 100, half: true },
      { name: "role", label: "Role", type: "text", max: 100, half: true },
      { name: "company", label: "Company", type: "text", max: 100, half: true },
      { name: "avatar", label: "Photo", type: "image", nullable: true },
      { name: "url", label: "Link", type: "url", nullable: true, help: "Their LinkedIn or website (optional)." },
      published,
    ],
    columns: ["author", "company"],
    orderBy: [{ sortOrder: "asc" }],
    sortable: true,
    publishable: true,
    creatable: true,
    search: ["author", "company", "quote"],
    builtIn: () => builtInTestimonials,
    publicHref: () => "/#testimonials",
  },
  {
    key: "gear",
    model: "gearItem",
    label: "Gear",
    singular: "Gear item",
    description: "Your setup on /gear: each thing with why it's the one, and where you bought it.",
    sections: [
      ["The item", ["name", "brand", "category", "photo", "details", "specs"]],
      ["Where I bought it", ["shopName", "shopUrl", "affiliate"]],
      ["On the site", ["published"]],
    ],
    fields: [
      { name: "name", label: "Name", type: "text", required: true, max: 120, half: true, placeholder: "MacBook Pro (M5)" },
      { name: "brand", label: "Brand", type: "text", max: 60, half: true, placeholder: "Apple" },
      {
        name: "category",
        label: "Listed under",
        type: "select",
        required: true,
        half: true,
        options: GEAR_CATEGORIES.map((category) => ({ value: category, label: category })),
      },
      { name: "photo", label: "Photo", type: "image", nullable: true, help: "On a plain background works best." },
      { name: "details", label: "Why this one", type: "markdown", max: 2000, help: "What it's for and why you chose it. Markdown." },
      { name: "specs", label: "Quick facts", type: "tags", help: "Short chips, e.g. M5 Pro, 32 GB, 1 TB. Press Enter after each." },
      { name: "shopName", label: "Shop", type: "text", max: 60, half: true, placeholder: "Power Mac Center", help: "The button says “Where I bought it: <shop>”." },
      { name: "shopUrl", label: "Shop link", type: "url", nullable: true, half: true, help: "Empty hides the button." },
      { name: "affiliate", label: "Affiliate link", type: "boolean", help: "Shows “affiliate link” beside the button, and tells search engines (rel=\"sponsored\")." },
      published,
    ],
    columns: ["name", "category"],
    orderBy: [{ sortOrder: "asc" }],
    sortable: true,
    publishable: true,
    creatable: true,
    search: ["name", "brand", "category"],
    builtIn: () => builtInGear,
    publicHref: () => "/gear",
  },
  {
    key: "marquee",
    model: "marqueeItem",
    label: "Marquee",
    singular: "Line",
    description: "Lines that scroll in a thin strip under the site's header, each its own strip, in this order. Switch the whole strip off in Settings → Features.",
    sections: [
      ["The line", ["text", "url", "published"]],
      ["Look", ["textColor", "backgroundColor", "size", "separator", "speed", "pauseOnHover"]],
      ["When", ["startsAt", "endsAt"]],
    ],
    fields: [
      { name: "text", label: "Text", type: "text", required: true, max: 200, placeholder: "New on horyezon.dev: …" },
      { name: "url", label: "Link", type: "url", nullable: true, help: "Optional: the whole strip becomes a link. A page here (/log) or a full address." },
      published,
      { name: "textColor", label: "Text colour", type: "color", required: true, half: true },
      { name: "backgroundColor", label: "Background", type: "color", required: true, half: true },
      { name: "size", label: "Text size", type: "select", required: true, half: true, options: MARQUEE_SIZES.map(({ value, label }) => ({ value, label })) },
      { name: "separator", label: "Between repeats", type: "select", required: true, half: true, options: MARQUEE_SEPARATORS.map((value) => ({ value, label: value })) },
      { name: "speed", label: "Seconds per loop", type: "number", required: true, half: true, min: MARQUEE_MIN_SPEED, max: MARQUEE_MAX_SPEED, help: "Lower is faster (5–120)." },
      { name: "pauseOnHover", label: "Pause under the pointer", type: "boolean", help: "Stops while the mouse is over it, so a link is easy to click." },
      { name: "startsAt", label: "Show from", type: "date", nullable: true, half: true, help: "Empty: from now." },
      { name: "endsAt", label: "Show until", type: "date", nullable: true, half: true, help: "Empty: until you unpublish it. The day itself counts." },
    ],
    columns: ["text", "speed", "startsAt", "endsAt"],
    orderBy: [{ sortOrder: "asc" }],
    sortable: true,
    publishable: true,
    creatable: true,
    search: ["text"],
    builtIn: () => builtInMarquee,
    publicHref: () => "/",
  },
  {
    // Edited in its own studio (app/admin/(panel)/merch): these fields are
    // what the API checks and the OpenAPI docs list.
    key: "merch",
    model: "merchDesign",
    label: "Merch",
    singular: "Design",
    description: "The logo on a T-shirt, a mug, a laptop sticker and more: each design saved, downloadable as a picture, and shown on /merch.",
    sections: [
      ["Design", ["name", "product", "variant", "color", "description", "published"]],
      ["Logo", ["logoStyle", "logoColors", "logoColor", "logoSize", "logoX", "logoY", "background"]],
    ],
    fields: [
      { name: "name", label: "Name", type: "text", required: true, max: 80 },
      { name: "product", label: "Product", type: "select", required: true, half: true, options: MERCH_PRODUCTS.map((value) => ({ value, label: MERCH[value].label })) },
      { name: "variant", label: "Type", type: "text", max: 20, half: true, help: "Crew neck, V-neck, glossy, matte… (the studio offers each product's own)." },
      { name: "color", label: "Product colour", type: "color", required: true, half: true },
      { name: "background", label: "Background", type: "color", required: true, half: true, help: "Behind it on /merch, and in “PNG on a background”." },
      { name: "logoStyle", label: "Logo", type: "select", required: true, half: true, options: LOGO_STYLES.map(({ value, label }) => ({ value, label })) },
      { name: "logoColors", label: "Logo colours", type: "select", required: true, half: true, options: LOGO_COLOR_MODES.map(({ value, label }) => ({ value, label })) },
      { name: "logoColor", label: "One colour", type: "color", required: true, half: true },
      { name: "logoSize", label: "Logo size (% of the print area)", type: "number", required: true, min: 10, max: 100, half: true },
      { name: "logoX", label: "Left ↔ right", type: "number", required: true, min: -50, max: 50, half: true },
      { name: "logoY", label: "Up ↕ down", type: "number", required: true, min: -50, max: 50, half: true },
      { name: "description", label: "Description", type: "textarea", max: 300, help: "A line under it on /merch." },
      published,
    ],
    columns: ["name", "product", "color"],
    orderBy: [{ sortOrder: "asc" }],
    sortable: true,
    publishable: true,
    creatable: true,
    search: ["name", "product"],
    builtIn: () => builtInMerch,
    publicHref: () => "/merch",
  },
  {
    key: "messages",
    model: "message",
    label: "Messages",
    singular: "Message",
    description: "What visitors sent through the contact form.",
    sections: [["Message", ["name", "email", "company", "topic", "budget", "body", "status"]]],
    fields: [
      { name: "name", label: "Name", type: "text", readOnly: true },
      { name: "email", label: "Email", type: "email", readOnly: true },
      { name: "company", label: "Company", type: "text", readOnly: true },
      { name: "topic", label: "Topic", type: "text", readOnly: true },
      { name: "budget", label: "Budget", type: "text", readOnly: true },
      { name: "body", label: "Message", type: "textarea", readOnly: true },
      {
        name: "status",
        label: "Status",
        type: "select",
        required: true,
        options: [
          { value: "NEW", label: "New" },
          { value: "READ", label: "Read" },
          { value: "ARCHIVED", label: "Archived" },
        ],
      },
    ],
    columns: ["name", "topic", "status", "createdAt"],
    orderBy: [{ createdAt: "desc" }],
    sortable: false,
    publishable: false,
    creatable: false,
    search: ["name", "email", "company", "body"],
    builtIn: () => [],
  },
  {
    key: "scores",
    model: "gameScore",
    label: "Arcade scores",
    singular: "Score",
    description: "Every verified score. Rename a player's name if it's rude, or delete a score (it goes to the Trash).",
    sections: [
      ["Score", ["game", "name", "score"]],
      ["The round", ["details"]],
    ],
    fields: [
      { name: "game", label: "Game", type: "select", readOnly: true, options: GAMES.map((game) => ({ value: game.id, label: game.name })) },
      { name: "name", label: "Player name", type: "text", required: true, max: 16 },
      { name: "score", label: "Score", type: "number", readOnly: true },
      {
        name: "details",
        label: "What the server checked",
        type: "details",
        readOnly: true,
        help: "Pick the Stack keeps each brief, the stack picked and the player's reason with its grade (emails and phone numbers removed).",
      },
    ],
    columns: ["name", "game", "score", "createdAt"],
    orderBy: [{ createdAt: "desc" }],
    sortable: false,
    publishable: false,
    creatable: false,
    search: ["name", "game"],
    builtIn: () => [],
    publicHref: (row) => `/play/${String(row.game)}`,
  },
];

export function getResource(key: string): ResourceDef | undefined {
  return RESOURCES.find((resource) => resource.key === key);
}

/** A row's title in lists, the Trash and confirm dialogs. */
export function rowTitle(resource: ResourceDef, row: Record<string, unknown>): string {
  const value = row[resource.columns[0]];
  return typeof value === "string" && value.trim() ? value : resource.singular;
}
