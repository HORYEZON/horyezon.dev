/**
 * lib/content/labels.ts — how statuses and kinds are named and coloured.
 *
 * One table each, so the home page, the work list, the museum's door lamps and
 * the admin all agree. `tone` maps to the theme colours (ok / warn / idle).
 */
import type { ExperienceKind, ProjectStatus } from "./types";

/** ok green · warn amber · idle grey · down red (a failing status check). */
export type Tone = "ok" | "warn" | "idle" | "down";

export const PROJECT_STATUS_META: Record<
  ProjectStatus,
  { label: string; tone: Tone; description: string }
> = {
  LIVE: { label: "Live", tone: "ok", description: "In production and used by real people" },
  BETA: { label: "Beta", tone: "ok", description: "Live, still being shaped" },
  BUILDING: { label: "Building", tone: "warn", description: "Under active development" },
  RND: { label: "R&D", tone: "idle", description: "An engine or experiment" },
  PLANNING: { label: "Planning", tone: "idle", description: "Designed, not built yet" },
  ARCHIVED: { label: "Archived", tone: "idle", description: "No longer maintained" },
};

export const EXPERIENCE_KIND_LABEL: Record<ExperienceKind, string> = {
  WORK: "Work",
  EDUCATION: "Education",
  CERTIFICATION: "Certification",
  AWARD: "Award",
};

/** Gear & workspace's headings, in the order /gear lists them. */
export const GEAR_CATEGORIES = ["Computer", "Displays", "Desk & chair", "Input", "Audio", "Camera & light", "Network & power", "Software", "Everyday carry"] as const;

/** Items grouped under their headings, in GEAR_CATEGORIES order (an unknown heading goes last), keeping each group's order. */
export function groupGear<T extends { category: string }>(items: T[]): Array<{ category: string; items: T[] }> {
  const rank = (category: string) => {
    const index = (GEAR_CATEGORIES as readonly string[]).indexOf(category);
    return index === -1 ? GEAR_CATEGORIES.length : index;
  };
  const categories = [...new Set(items.map((item) => item.category))].sort((a, b) => rank(a) - rank(b));
  return categories.map((category) => ({ category, items: items.filter((item) => item.category === category) }));
}

/** Tailwind classes for a tone's dot. */
export const TONE_DOT: Record<Tone, string> = {
  ok: "bg-ok",
  warn: "bg-warn",
  idle: "bg-subtle",
  down: "bg-down",
};

/** Tailwind classes for a tone's text. */
export const TONE_TEXT: Record<Tone, string> = {
  ok: "text-ok",
  warn: "text-warn",
  idle: "text-subtle",
  down: "text-down",
};
