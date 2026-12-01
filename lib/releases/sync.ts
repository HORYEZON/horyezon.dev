/**
 * lib/releases/sync.ts — copies the products' release notes into the ship log.
 *
 * Run by the scheduled jobs (/api/cron/status, job "releases") and by
 * Admin → Ship log → Sync now (/api/admin/releases/sync). For each project
 * with a feed (Project.releaseNotesUrl):
 *
 *   1. fetch its published notes (lib/releases/feed.ts);
 *   2. keep the ones changed since the last sync (Project.releaseNotesSyncedAt,
 *      by the product's own clock), so a release deleted here for good stays
 *      deleted unless its note changes again;
 *   3. work out what to add and update (lib/releases/plan.ts: the owner's
 *      edits and the Trash always win);
 *   4. write it all, and the new "synced up to", in one transaction.
 *
 * One project failing (its site is down) doesn't stop the others. Notes are
 * only ever added or updated here, never deleted: a note removed from a
 * product stays in the ship log until it's deleted in the admin.
 */
import "server-only";
import { db } from "@/lib/db";
import { fetchFeed } from "./feed";
import { planSync, type SkipReason } from "./plan";

export type ProjectSync = {
  project: string;
  /** Notes in the feed, and how many had changed since the last sync. */
  notes: number;
  changed: number;
  created: number;
  updated: number;
  unchanged: number;
  skipped: Array<{ noteId: string; reason: SkipReason }>;
  /** Notes in the feed that didn't make sense (no title, a bad date…). */
  dropped: number;
  error?: string;
};

export type SyncReport = { projects: ProjectSync[]; changed: boolean; skipped?: string };

export async function syncReleaseNotes({ fetcher = fetch }: { fetcher?: typeof fetch } = {}): Promise<SyncReport> {
  if (!db) return { projects: [], changed: false, skipped: "No database: copies of the notes are kept in the ship log, so the sync needs DATABASE_URL." };
  const client = db;

  const projects = await client.project.findMany({
    where: { deletedAt: null, releaseNotesUrl: { not: null } },
    select: { id: true, slug: true, releaseNotesUrl: true, releaseNotesSyncedAt: true },
    orderBy: { sortOrder: "asc" },
  });

  const results: ProjectSync[] = [];
  for (const project of projects) {
    const result: ProjectSync = { project: project.slug, notes: 0, changed: 0, created: 0, updated: 0, unchanged: 0, skipped: [], dropped: 0 };
    results.push(result);
    try {
      const { notes, dropped } = await fetchFeed(project.releaseNotesUrl!, fetcher);
      result.notes = notes.length;
      result.dropped = dropped;
      const since = project.releaseNotesSyncedAt?.getTime() ?? -Infinity;
      const fresh = notes.filter((note) => note.updatedAt.getTime() > since);
      result.changed = fresh.length;
      if (fresh.length === 0) continue;

      const rows = await client.shipLogEntry.findMany({
        where: { projectSlug: project.slug },
        select: { id: true, externalId: true, version: true, source: true, customized: true, deletedAt: true, title: true, body: true, category: true, shippedAt: true },
      });
      const plan = planSync(rows, fresh);
      const newest = new Date(Math.max(...notes.map((note) => note.updatedAt.getTime())));

      await client.$transaction([
        client.shipLogEntry.createMany({
          data: plan.create.map((release) => ({ ...release, projectSlug: project.slug, source: "sync", published: true })),
          // Two syncs at once (the schedule and "Sync now") can't add a note twice.
          skipDuplicates: true,
        }),
        ...plan.update.map(({ id, data }) => client.shipLogEntry.update({ where: { id }, data })),
        client.project.update({ where: { id: project.id }, data: { releaseNotesSyncedAt: newest } }),
      ]);
      result.created = plan.create.length;
      result.updated = plan.update.length;
      result.unchanged = plan.unchanged;
      result.skipped = plan.skipped;
    } catch (error) {
      result.error = error instanceof Error ? error.message.split("\n")[0] : String(error);
    }
  }

  return { projects: results, changed: results.some((result) => result.created + result.updated > 0) };
}
