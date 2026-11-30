/**
 * /admin/[resource]/[id] — edit one row of any resource.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminPageHeader, ReadOnlyNotice } from "@/components/admin/AdminBits";
import { ResourceForm } from "@/components/admin/ResourceForm";
import { getRow, projectOptions } from "@/lib/admin/data";
import { getResource, rowTitle } from "@/lib/admin/resources";
import { features } from "@/lib/env";

type Params = { params: Promise<{ resource: string; id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { resource: key, id } = await params;
  const resource = getResource(key);
  const row = resource ? await getRow(resource, id) : null;
  return { title: resource && row ? rowTitle(resource, row) : "Not found" };
}

export default async function EditResourcePage({ params }: Params) {
  const { resource: key, id } = await params;
  const resource = getResource(key);
  if (!resource) notFound();
  const row = await getRow(resource, id);
  if (!row) notFound();
  const projects = await projectOptions();

  return (
    <>
      <AdminPageHeader title={rowTitle(resource, row)} description={`${resource.singular} · ${resource.label}`} />
      {!features.database ? <ReadOnlyNotice /> : null}
      {row.deletedAt ? (
        <p className="mb-6 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm">This is in the Trash. Restore it from Admin → Trash to show it again.</p>
      ) : null}
      <ResourceForm
        resourceKey={resource.key}
        row={row}
        readOnly={!features.database}
        uploadsEnabled={features.uploads}
        projects={projects}
      />
    </>
  );
}
