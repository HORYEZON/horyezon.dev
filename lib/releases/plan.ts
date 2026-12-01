/**
 * lib/releases/plan.ts — what a sync should change, worked out without
 * touching the database (so the rules can be tested on their own).
 *
 * The ship log holds three kinds of release (ShipLogEntry.source):
 *   - "import": from a product's Progress Timeline, one per version
 *               (externalId "timeline:v7.8");
 *   - "sync":   from a product's release notes (externalId "note:<id>");
 *   - "manual": written in Admin → Ship log.
 *
 * For each note, in the order they were published:
 *   1. A release already copied from this note is updated, if the note changed.
 *   2. Otherwise, a note naming a version takes over that version's imported
 *      release: the visitor-facing note replaces the timeline's engineering
 *      title, so the version shows once, not twice.
 *   3. Otherwise it's added as a new release.
 *
 * The owner always wins: a release edited here (customized) or put in the
 * Trash is never changed, and a version the owner wrote or edited by hand
 * doesn't get a second copy from a note. A second note for the same version
 * (two features in one release) is added beside the first.
 */
import { manilaDay } from "@/lib/utils";
import type { FeedNote } from "./feed";

/** The columns the plan reads from each of the project's existing releases. */
export type ExistingRelease = {
  id: string;
  externalId: string | null;
  version: string;
  source: string;
  customized: boolean;
  deletedAt: Date | null;
  title: string;
  body: string;
  category: string;
  shippedAt: Date;
};

/** What a note writes into a release. */
export type ReleaseContent = { title: string; body: string; category: string; version: string; shippedAt: Date };

export type SkipReason = "edited here" | "in the Trash" | "written here";

export type SyncPlan = {
  create: Array<ReleaseContent & { externalId: string }>;
  update: Array<{ id: string; data: ReleaseContent & { externalId?: string; source?: "sync" } }>;
  skipped: Array<{ noteId: string; reason: SkipReason }>;
  unchanged: number;
};

export const noteKey = (noteId: string) => `note:${noteId}`;

/**
 * The ship log keeps days, not times (midnight UTC, like the date field in
 * the admin): a note published at 1 a.m. in Manila on the 30th ships on the 30th.
 */
export function shipDay(date: Date): Date {
  return new Date(`${manilaDay(date)}T00:00:00.000Z`);
}

function contentOf(note: FeedNote): ReleaseContent {
  return { title: note.title, body: note.body, category: note.category, version: note.version ?? "", shippedAt: shipDay(note.publishedAt) };
}

function sameContent(row: ExistingRelease, content: ReleaseContent): boolean {
  return (
    row.title === content.title &&
    row.body === content.body &&
    row.category === content.category &&
    row.version === content.version &&
    row.shippedAt.getTime() === content.shippedAt.getTime()
  );
}

export function planSync(rows: ExistingRelease[], notes: FeedNote[]): SyncPlan {
  const plan: SyncPlan = { create: [], update: [], skipped: [], unchanged: 0 };
  const byKey = new Map(rows.filter((row) => row.externalId).map((row) => [row.externalId!, row]));
  const claimed = new Set<string>();
  const ordered = [...notes].sort((a, b) => a.publishedAt.getTime() - b.publishedAt.getTime() || a.id.localeCompare(b.id));

  for (const note of ordered) {
    const content = contentOf(note);
    const skip = (reason: SkipReason) => plan.skipped.push({ noteId: note.id, reason });

    // 1. Copied before.
    const copy = byKey.get(noteKey(note.id));
    if (copy) {
      if (copy.deletedAt) skip("in the Trash");
      else if (copy.customized) skip("edited here");
      else if (sameContent(copy, content)) plan.unchanged++;
      else plan.update.push({ id: copy.id, data: content });
      continue;
    }

    // 2. The version's own release: imported (take it over) or the owner's (leave it).
    if (note.version) {
      const versionRows = rows.filter((row) => row.version === note.version && row.source !== "sync" && !claimed.has(row.id));
      const imported = versionRows.find((row) => row.source === "import" && !row.deletedAt && !row.customized);
      if (imported) {
        claimed.add(imported.id);
        plan.update.push({ id: imported.id, data: { ...content, externalId: noteKey(note.id), source: "sync" } });
        continue;
      }
      const owners = versionRows.find((row) => !row.deletedAt);
      if (owners) {
        skip(owners.source === "manual" ? "written here" : "edited here");
        continue;
      }
      if (versionRows.length > 0) {
        skip("in the Trash");
        continue;
      }
    }

    // 3. New.
    plan.create.push({ ...content, externalId: noteKey(note.id) });
  }
  return plan;
}

/** The fields that make a release what it is; changing any of them is an edit. */
export const RELEASE_CONTENT_FIELDS = ["projectSlug", "version", "shippedAt", "category", "title", "body", "url"] as const;

/** Dates compare by day (the admin's date field has no time); "" and null are the same. */
const comparable = (value: unknown) => {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) return value.slice(0, 10);
  return value === "" || value === undefined ? null : value;
};

/**
 * An admin save to an imported or synced release: if it changes what the
 * release says, it's the owner's now (customized), and the sync leaves it
 * alone. Switching "Keep my edits" off without changing anything else hands
 * it back to the sync. Trash, restore and the published switch aren't edits.
 */
export function markCustomized(before: Record<string, unknown>, data: Record<string, unknown>): Record<string, unknown> {
  if (before.source === "manual" || before.source === undefined) return data;
  const edited = RELEASE_CONTENT_FIELDS.some((field) => field in data && comparable(data[field]) !== comparable(before[field]));
  return edited ? { ...data, customized: true } : data;
}
