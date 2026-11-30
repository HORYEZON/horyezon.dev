/**
 * /admin/trash — deleted items from every resource, to restore or delete for good.
 */
import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/AdminBits";
import { TrashView } from "@/components/admin/TrashView";
import { listRows } from "@/lib/admin/data";
import { RESOURCES } from "@/lib/admin/resources";
import { features } from "@/lib/env";

export const metadata: Metadata = { title: "Trash" };

export default async function TrashPage() {
  const groups = await Promise.all(
    RESOURCES.map(async (resource) => ({ key: resource.key, rows: (await listRows(resource, { trash: true })).rows }))
  );
  return (
    <>
      <AdminPageHeader title="Trash" description="Deleted things wait here. Restore puts one back exactly as it was." />
      {features.database ? (
        <TrashView initialGroups={groups} />
      ) : (
        <p className="rounded-2xl border px-5 py-12 text-center text-sm text-subtle">The Trash works once the database is connected.</p>
      )}
    </>
  );
}
