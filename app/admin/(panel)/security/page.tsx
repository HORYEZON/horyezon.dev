/**
 * app/admin/(panel)/security/page.tsx — Admin → Security (v1.10,
 * kalamari.arts' Docs/Admin_LoginSecurity_120626.md): two-factor, the personal PIN and the
 * sign-in history, the way kalamari.arts and its siblings have them.
 */
import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/AdminBits";
import { SecurityPanel } from "@/components/admin/SecurityPanel";
import { env, features } from "@/lib/env";
import { readAdminSecurity, securityTablesReady } from "@/lib/security/admin-security";
import { recentSignIns } from "@/lib/login-history/server";

export const metadata: Metadata = { title: "Security" };
export const dynamic = "force-dynamic";

export default async function SecurityPage() {
  // Connected but not yet `yarn db:push`ed: the panel says so instead of offering buttons that can't save.
  const ready = features.database && (await securityTablesReady());
  const security = ready ? await readAdminSecurity().catch(() => null) : null;
  const signIns = ready ? await recentSignIns(10).catch(() => []) : [];
  return (
    <>
      <AdminPageHeader
        title="Security"
        description="Two-factor authentication, your personal PIN, and every sign-in to this admin: when, how, from where and on what device."
      />
      <SecurityPanel
        email={env.auth.adminEmail ?? ""}
        initialTotpEnabled={Boolean(security?.totpEnabled)}
        initialPin={{ setAt: security?.pinSetAt?.toISOString() ?? null, lockedUntil: security?.pinLockedUntil?.toISOString() ?? null }}
        recentSignIns={signIns}
        databaseReady={ready}
      />
    </>
  );
}
