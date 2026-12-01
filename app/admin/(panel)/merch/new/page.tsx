/**
 * /admin/merch/new — a new merch design in the studio, starting as a black
 * crew-neck T-shirt with the ring in its own colours.
 */
import type { Metadata } from "next";
import { AdminPageHeader, ReadOnlyNotice } from "@/components/admin/AdminBits";
import { MerchStudio, type MerchDraft } from "@/components/admin/MerchStudio";
import { readSettings } from "@/lib/admin/settings";
import { MERCH } from "@/lib/merch";

export const metadata: Metadata = { title: "New design" };

const START: MerchDraft = {
  name: "",
  product: "tee",
  variant: MERCH.tee.variants[0].value,
  color: MERCH.tee.color,
  logoStyle: "mark",
  logoColors: "studio",
  logoColor: "#FFFFFF",
  logoSize: 60,
  logoX: 0,
  logoY: 0,
  background: "#F4F4F6",
  description: "",
  published: true,
};

export default async function NewMerchPage() {
  const { settings, source } = await readSettings();
  return (
    <>
      <AdminPageHeader title="New design" description="Pick a product, then place the ring on it. Download it any time; save it to keep it and show it on /merch." />
      {source === "built-in" ? <ReadOnlyNotice /> : null}
      <MerchStudio id={null} initial={START} logo={settings.logo} readOnly={source === "built-in"} />
    </>
  );
}
