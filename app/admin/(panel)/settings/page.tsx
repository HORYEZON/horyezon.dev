/**
 * /admin/settings — the site settings document, with cards above it to the
 * other settings pages (Maintenance, API Docs, System; v1.4.1, laid out like
 * kalamari.arts' and scriptovernovel.music's Settings).
 */
import type { Metadata } from "next";
import { AdminPageHeader, ReadOnlyNotice } from "@/components/admin/AdminBits";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { SettingsLinks } from "@/components/admin/SettingsLinks";
import { adminPaths } from "@/lib/admin/openapi";
import { readSettings } from "@/lib/admin/settings";
import { features } from "@/lib/env";
import { buildOpenApiSpec, countOperations } from "@/lib/openapi";
import { readAdminSecurity } from "@/lib/security/admin-security";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { settings, source } = await readSettings();
  const security = features.database ? await readAdminSecurity().catch(() => null) : null;
  return (
    <>
      <AdminPageHeader title="Settings" description="Who you are, how to reach you, and what the site shows." />
      {source === "built-in" ? <ReadOnlyNotice /> : null}
      <SettingsLinks maintenance={settings.maintenance} operations={countOperations(buildOpenApiSpec(adminPaths()))} twoFactorOn={Boolean(security?.totpEnabled)} />
      <SettingsForm initial={settings} readOnly={source === "built-in"} uploadsEnabled={features.uploads} />
    </>
  );
}
