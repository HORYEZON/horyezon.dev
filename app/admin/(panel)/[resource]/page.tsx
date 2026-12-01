/**
 * /admin/[resource] — the list page for any resource (Projects, Ship log, …).
 */
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminPageHeader, ReadOnlyNotice } from "@/components/admin/AdminBits";
import { ReleaseSyncButton } from "@/components/admin/ReleaseSyncButton";
import { ResourceTable } from "@/components/admin/ResourceTable";
import { ButtonLink } from "@/components/ui/Button";
import { listRows } from "@/lib/admin/data";
import { getResource } from "@/lib/admin/resources";

type Params = { params: Promise<{ resource: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  return { title: getResource((await params).resource)?.label ?? "Not found" };
}

export default async function ResourceListPage({ params }: Params) {
  const resource = getResource((await params).resource);
  if (!resource) notFound();
  const { rows, source } = await listRows(resource);
  const readOnly = source === "built-in";

  return (
    <>
      <AdminPageHeader
        title={resource.label}
        description={resource.description}
        actions={
          readOnly ? null : (
            <>
              {/* The ship log also fills itself from the products' release notes. */}
              {resource.model === "shipLogEntry" ? <ReleaseSyncButton /> : null}
              {resource.creatable ? (
                <ButtonLink href={`/admin/${resource.key}/new`} size="sm">
                  <Plus size={14} /> Add {resource.singular.toLowerCase()}
                </ButtonLink>
              ) : null}
            </>
          )
        }
      />
      {readOnly ? <ReadOnlyNotice /> : null}
      <ResourceTable resourceKey={resource.key} initialRows={rows} readOnly={readOnly} />
    </>
  );
}
