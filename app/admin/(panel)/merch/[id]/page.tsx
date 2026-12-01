/**
 * /admin/merch/[id] — one saved merch design in the studio.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminPageHeader, ReadOnlyNotice } from "@/components/admin/AdminBits";
import { MerchStudio, type MerchDraft } from "@/components/admin/MerchStudio";
import { getRow } from "@/lib/admin/data";
import { getResource } from "@/lib/admin/resources";
import { readSettings } from "@/lib/admin/settings";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Merch design" };

type Params = { params: Promise<{ id: string }> };

export default async function MerchDesignPage({ params }: Params) {
  const { id } = await params;
  const [row, { settings }] = await Promise.all([getRow(getResource("merch")!, id), readSettings()]);
  if (!row || row.deletedAt) notFound();
  const initial: MerchDraft = {
    name: String(row.name),
    product: String(row.product),
    variant: String(row.variant),
    color: String(row.color),
    logoStyle: String(row.logoStyle),
    logoColors: String(row.logoColors),
    logoColor: String(row.logoColor),
    logoSize: Number(row.logoSize),
    logoX: Number(row.logoX),
    logoY: Number(row.logoY),
    background: String(row.background),
    description: String(row.description ?? ""),
    published: Boolean(row.published),
  };
  return (
    <>
      <AdminPageHeader title={initial.name || "Merch design"} description="Change anything; the preview is the picture you download." />
      {!db ? <ReadOnlyNotice /> : null}
      <MerchStudio id={id} initial={initial} logo={settings.logo} readOnly={!db} />
    </>
  );
}
