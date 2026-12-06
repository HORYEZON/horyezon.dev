/**
 * /admin/maintenance — horyezon.dev's own maintenance mode (v1.4): the whole
 * public site offline behind the maintenance page, or only some pages. See
 * components/admin/MaintenanceForm.tsx and lib/maintenance.ts. (The other
 * products' maintenance switches are their own, in their own admins.)
 */
import type { Metadata } from "next";
import { AdminPageHeader, ReadOnlyNotice } from "@/components/admin/AdminBits";
import { MaintenanceForm } from "@/components/admin/MaintenanceForm";
import { readSettings } from "@/lib/admin/settings";

export const metadata: Metadata = { title: "Maintenance" };

export default async function MaintenanceSettingsPage() {
  const { settings, source } = await readSettings();
  const { logo, brand, person } = settings;
  return (
    <>
      <AdminPageHeader
        title="Maintenance"
        description="Take horyezon.dev offline while you work on it: visitors see a page with the Horyezon ring turning and glowing, and the admin keeps working."
      />
      {source === "built-in" ? <ReadOnlyNotice /> : null}
      <MaintenanceForm
        initial={settings.maintenance}
        readOnly={source === "built-in"}
        page={{ company: brand.company, shortName: brand.shortName, personName: person.name, glow: logo.places.maintenance.glow ?? logo.glow }}
      />
    </>
  );
}
