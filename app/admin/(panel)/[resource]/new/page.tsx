/**
 * /admin/[resource]/new — add a row to any resource.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminPageHeader, ReadOnlyNotice } from "@/components/admin/AdminBits";
import { ResourceForm } from "@/components/admin/ResourceForm";
import { projectOptions } from "@/lib/admin/data";
import { getResource } from "@/lib/admin/resources";
import { features } from "@/lib/env";

type Params = { params: Promise<{ resource: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const resource = getResource((await params).resource);
  return { title: resource ? `New ${resource.singular.toLowerCase()}` : "Not found" };
}

export default async function NewResourcePage({ params }: Params) {
  const resource = getResource((await params).resource);
  if (!resource || !resource.creatable) notFound();
  const projects = await projectOptions();

  return (
    <>
      <AdminPageHeader title={`New ${resource.singular.toLowerCase()}`} description={resource.description} />
      {!features.database ? <ReadOnlyNotice /> : null}
      <ResourceForm resourceKey={resource.key} row={null} readOnly={!features.database} uploadsEnabled={features.uploads} projects={projects} />
    </>
  );
}
