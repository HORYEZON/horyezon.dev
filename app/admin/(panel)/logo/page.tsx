/**
 * /admin/logo — the Logo Studio: the two rings' colours, speeds, directions
 * and thickness, the glow, each place's logo (the maintenance page's too),
 * and the icons. See components/admin/LogoStudio.tsx.
 */
import type { Metadata } from "next";
import { AdminPageHeader, ReadOnlyNotice } from "@/components/admin/AdminBits";
import { LogoStudio } from "@/components/admin/LogoStudio";
import { readSettings } from "@/lib/admin/settings";

export const metadata: Metadata = { title: "Logo" };

export default async function LogoPage() {
  const { settings, source } = await readSettings();
  return (
    <>
      <AdminPageHeader
        title="Logo"
        description="The ring is two rings: set how each one looks and turns. The site, the favicon, the app icons and the share cards all follow what you save here."
      />
      {source === "built-in" ? <ReadOnlyNotice /> : null}
      <LogoStudio
        initial={settings.logo}
        readOnly={source === "built-in"}
        site={{
          shortName: settings.brand.shortName,
          knownAs: settings.person.knownAs,
          company: settings.brand.company,
          name: settings.person.name,
          title: settings.person.title,
          maintenanceMessage: settings.maintenance.message,
        }}
      />
    </>
  );
}
