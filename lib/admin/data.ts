/**
 * lib/admin/data.ts — reading and writing any resource, for the admin.
 *
 * Unlike the public getters (lib/content), these see drafts and the Trash,
 * and they are never cached. Every function takes a ResourceDef
 * (lib/admin/resources.ts) and works the same way for each content type.
 *
 * Without a database, lists show the built-in content (read-only) and every
 * write throws DatabaseUnavailableError, which the API answers with a 503.
 *
 * Deleting is two steps, as in the other Horyezon admins: delete moves a row
 * to the Trash (deletedAt is set), and only a row already in the Trash can be
 * deleted for good.
 *
 * The ship log is the one list with rules of its own: without a database it
 * shows every built-in release (content/releases.ts, too many to ship to the
 * browser in the registry), and saving an imported or synced release marks
 * it as edited here, so the sync leaves it alone (lib/releases/plan.ts).
 */
import "server-only";
import { Prisma, type PrismaClient } from "@prisma/client";
import { builtInReleases } from "@/content/releases";
import { db, requireDb } from "@/lib/db";
import type { ContentSource } from "@/lib/content/types";
import { HttpError } from "@/lib/http";
import { markCustomized } from "@/lib/releases/plan";
import { getResource, type ModelName, type ResourceDef } from "./resources";

export type Row = Record<string, unknown> & { id: string };

/**
 * The few Prisma methods this module uses, typed loosely enough to work for
 * any model. Each resource names its model, and this is the one place that
 * looks the delegate up by that name.
 */
type Delegate = {
  findMany(args: object): Promise<Row[]>;
  findUnique(args: object): Promise<Row | null>;
  create(args: object): Promise<Row>;
  update(args: object): Promise<Row>;
  delete(args: object): Promise<Row>;
  count(args?: object): Promise<number>;
  aggregate(args: object): Promise<{ _max: Record<string, number | null> }>;
};

function delegate(client: PrismaClient, model: ModelName): Delegate {
  return (client as unknown as Record<ModelName, Delegate>)[model];
}

/** Rows as plain JSON (Dates → ISO strings), ready for client components and responses. */
function plain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Prisma's known errors → messages a person can act on (as HttpErrors). */
function translate(error: unknown, resource: ResourceDef): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      const target = (error.meta?.target as string[] | undefined)?.join(", ") ?? "a unique field";
      throw new HttpError(409, `Another ${resource.singular.toLowerCase()} already uses that ${target}.`);
    }
    if (error.code === "P2025") throw new HttpError(404, `That ${resource.singular.toLowerCase()} doesn't exist any more.`);
  }
  throw error;
}

/** A resource's built-in rows (the ship log's in full). */
function builtInRows(resource: ResourceDef): Row[] {
  return resource.model === "shipLogEntry" ? builtInReleases() : resource.builtIn();
}

export async function listRows(
  resource: ResourceDef,
  { trash = false }: { trash?: boolean } = {}
): Promise<{ rows: Row[]; source: ContentSource }> {
  if (!db) return { rows: trash ? [] : plain(builtInRows(resource)), source: "built-in" };
  const rows = await delegate(db, resource.model).findMany({
    where: { deletedAt: trash ? { not: null } : null },
    orderBy: trash ? [{ deletedAt: "desc" }] : resource.orderBy,
    take: 1000,
  });
  return { rows: plain(rows), source: "database" };
}

export async function getRow(resource: ResourceDef, id: string): Promise<Row | null> {
  if (!db) return plain(builtInRows(resource).find((row) => row.id === id) ?? null);
  return plain(await delegate(db, resource.model).findUnique({ where: { id } }));
}

export async function createRow(resource: ResourceDef, data: Record<string, unknown>): Promise<Row> {
  const model = delegate(requireDb(), resource.model);
  try {
    // New rows go to the end of a sortable list.
    if (resource.sortable && data.sortOrder === undefined) {
      const { _max } = await model.aggregate({ _max: { sortOrder: true } });
      data = { ...data, sortOrder: (_max.sortOrder ?? 0) + 1 };
    }
    return plain(await model.create({ data }));
  } catch (error) {
    translate(error, resource);
  }
}

export async function updateRow(resource: ResourceDef, id: string, data: Record<string, unknown>): Promise<Row> {
  const model = delegate(requireDb(), resource.model);
  try {
    if (resource.model === "shipLogEntry" && !("deletedAt" in data)) {
      const before = await model.findUnique({ where: { id } });
      if (!before) throw new HttpError(404, `That ${resource.singular.toLowerCase()} doesn't exist any more.`);
      data = markCustomized(before, data);
    }
    return plain(await model.update({ where: { id }, data }));
  } catch (error) {
    translate(error, resource);
  }
}

/** Step one of deleting: into the Trash. */
export async function trashRow(resource: ResourceDef, id: string): Promise<Row> {
  return updateRow(resource, id, { deletedAt: new Date() });
}

export async function restoreRow(resource: ResourceDef, id: string): Promise<Row> {
  return updateRow(resource, id, { deletedAt: null });
}

/** Step two: gone for good. Refuses a row that isn't in the Trash yet. */
export async function destroyRow(resource: ResourceDef, id: string): Promise<void> {
  const model = delegate(requireDb(), resource.model);
  const row = await model.findUnique({ where: { id } });
  if (!row) throw new HttpError(404, `That ${resource.singular.toLowerCase()} doesn't exist any more.`);
  if (!row.deletedAt) throw new HttpError(409, "Move it to the Trash first; only the Trash deletes for good.");
  await model.delete({ where: { id } });
}

/** Saves a new order: `ids` in the order they should appear. */
export async function reorderRows(resource: ResourceDef, ids: string[]): Promise<void> {
  const client = requireDb();
  const model = delegate(client, resource.model);
  await client.$transaction(ids.map((id, index) => model.update({ where: { id }, data: { sortOrder: index + 1 } }) as never));
}

/** The products a ship-log entry can belong to (the "project" field's choices). */
export async function projectOptions(): Promise<Array<{ slug: string; name: string }>> {
  const { rows } = await listRows(getResource("projects")!);
  return rows.map((row) => ({ slug: String(row.slug), name: String(row.name) }));
}

/** Rows per resource, for the dashboard. */
export async function countRows(resource: ResourceDef, where: Record<string, unknown> = {}): Promise<number> {
  if (!db) {
    return builtInRows(resource)
      .filter((row) => Object.entries(where).every(([key, value]) => (key === "deletedAt" ? true : row[key] === value))).length;
  }
  return delegate(db, resource.model).count({ where: { deletedAt: null, ...where } });
}
