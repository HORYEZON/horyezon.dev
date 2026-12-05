/**
 * /admin/multiplayer — the Museum Room's live visitors, their chat and the
 * words it hides (v1.2, ported from kalamari.arts' Gallery → Multiplayer).
 * See components/admin/MultiplayerAdmin.tsx.
 *
 * The settings are the `live` section of the site settings; whether the live
 * server is set up comes from the environment (MUSEUM_LIVE_URL and
 * MUSEUM_LIVE_SECRET), never shown here beyond yes or no.
 */
import type { Metadata } from "next";
import { AdminPageHeader, ReadOnlyNotice } from "@/components/admin/AdminBits";
import { MultiplayerAdmin } from "@/components/admin/MultiplayerAdmin";
import { readSettings } from "@/lib/admin/settings";
import { features } from "@/lib/env";
import { DEFAULT_BLOCKED_WORDS } from "@/lib/museum/live/defaultWords";

export const metadata: Metadata = { title: "Multiplayer" };

export default async function MultiplayerPage() {
  const { settings, source } = await readSettings();
  return (
    <>
      <AdminPageHeader
        title="Multiplayer"
        description="Visitors in the Museum Room at the same time see each other as characters with name tags, and can chat. No accounts: each visitor's name and look stay on their own device."
      />
      {source === "built-in" ? <ReadOnlyNotice /> : null}
      <MultiplayerAdmin initial={settings.live} serverReady={features.live} readOnly={source === "built-in"} builtInWords={DEFAULT_BLOCKED_WORDS} />
    </>
  );
}
