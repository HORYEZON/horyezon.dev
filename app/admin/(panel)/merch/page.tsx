/**
 * /admin/merch — the saved merch designs, as pictures. Each opens in the
 * studio (components/admin/MerchStudio.tsx). The list, publishing, the
 * Trash and the REST API are the admin registry's ("merch").
 */
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminPageHeader, ReadOnlyNotice } from "@/components/admin/AdminBits";
import { MerchMockup } from "@/components/merch/MerchMockup";
import { ButtonLink } from "@/components/ui/Button";
import { listRows } from "@/lib/admin/data";
import { getResource } from "@/lib/admin/resources";
import { readSettings } from "@/lib/admin/settings";
import type { MerchDesign } from "@/lib/content/types";
import { MERCH, isMerchProduct } from "@/lib/merch";

export const metadata: Metadata = { title: "Merch" };

export default async function MerchListPage() {
  const resource = getResource("merch")!;
  const [{ rows, source }, { settings }] = await Promise.all([listRows(resource), readSettings()]);
  const designs = rows as unknown as MerchDesign[];
  const readOnly = source === "built-in";

  return (
    <>
      <AdminPageHeader
        title="Merch"
        description={resource.description}
        actions={
          readOnly ? null : (
            <ButtonLink href="/admin/merch/new" size="sm">
              <Plus size={14} /> New design
            </ButtonLink>
          )
        }
      />
      {readOnly ? <ReadOnlyNotice /> : null}
      {!settings.features.merch ? (
        <p className="mb-6 rounded-xl border px-4 py-3 text-sm text-muted">
          /merch is switched off: <Link href="/admin/settings" className="underline">Settings → Features → Merch</Link>.
        </p>
      ) : null}
      {designs.length === 0 ? (
        <p className="rounded-2xl border border-dashed px-6 py-12 text-center text-sm text-subtle">No designs yet. Make the first one with New design.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {designs.map((design) => {
            const label = isMerchProduct(design.product) ? MERCH[design.product].label : design.product;
            return (
              <li key={design.id}>
                <Link href={`/admin/merch/${design.id}`} className="block overflow-hidden rounded-2xl border transition-colors hover:border-line-strong">
                  <MerchMockup design={design} logo={settings.logo} uid={`list-${design.id}`} withBackground className="block aspect-square w-full" />
                  <div className="flex items-center justify-between gap-2 border-t px-4 py-3">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{design.name}</span>
                      <span className="block font-mono text-[11px] text-subtle">{label}</span>
                    </span>
                    {!design.published ? <span className="rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase text-subtle">Draft</span> : null}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
