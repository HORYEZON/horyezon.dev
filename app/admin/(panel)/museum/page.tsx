/**
 * /admin/museum — the Museum Room's General Settings (v1.3): the visitor
 * tools, Filter Vision's looks and the minimap. See
 * components/admin/MuseumSettingsForm.tsx. (Multiplayer has its own page,
 * Admin → Multiplayer; the doors are each project's, Admin → Projects.)
 */
import type { Metadata } from "next";
import { AdminPageHeader, ReadOnlyNotice } from "@/components/admin/AdminBits";
import { MuseumSettingsForm } from "@/components/admin/MuseumSettingsForm";
import { readSettings } from "@/lib/admin/settings";

export const metadata: Metadata = { title: "Museum Room" };

export default async function MuseumSettingsPage() {
  const { settings, source } = await readSettings();
  return (
    <>
      <AdminPageHeader
        title="Museum Room"
        description="General Settings: which tools visitors get in the 3D room (the map, filters, light, photos, jump, gyroscope, gamepad), Filter Vision's looks, and the minimap in the corner."
      />
      {source === "built-in" ? <ReadOnlyNotice /> : null}
      <MuseumSettingsForm initial={settings.museum} readOnly={source === "built-in"} />
    </>
  );
}
