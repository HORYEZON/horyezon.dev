/**
 * /admin/entrance — what visitors meet before the home page: off, the
 * Splash, or the 3D foyer. See components/admin/EntranceForm.tsx.
 */
import type { Metadata } from "next";
import { AdminPageHeader, ReadOnlyNotice } from "@/components/admin/AdminBits";
import { EntranceForm } from "@/components/admin/EntranceForm";
import { readSettings } from "@/lib/admin/settings";

export const metadata: Metadata = { title: "Entrance" };

export default async function EntrancePage() {
  const { settings, source } = await readSettings();
  return (
    <>
      <AdminPageHeader
        title="Entrance"
        description="An optional first moment before the home page: a splash with the turning logo, or a small 3D foyer with one door, horyezon.dev. Then a transition into the site."
      />
      {source === "built-in" ? <ReadOnlyNotice /> : null}
      <EntranceForm initial={settings.entrance} readOnly={source === "built-in"} />
    </>
  );
}
