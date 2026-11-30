/**
 * /admin/settings — the site settings document.
 */
import type { Metadata } from "next";
import { AdminPageHeader, ReadOnlyNotice } from "@/components/admin/AdminBits";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { readSettings } from "@/lib/admin/settings";
import { features } from "@/lib/env";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { settings, source } = await readSettings();
  return (
    <>
      <AdminPageHeader title="Settings" description="Who you are, how to reach you, and what the site shows." />
      {source === "built-in" ? <ReadOnlyNotice /> : null}
      <SettingsForm initial={settings} readOnly={source === "built-in"} uploadsEnabled={features.uploads} />
    </>
  );
}
