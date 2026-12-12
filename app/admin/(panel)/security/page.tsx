/**
 * app/admin/(panel)/security/page.tsx — Admin → Security (v1.10,
 * kalamari.arts' Docs/Admin_LoginSecurity_120626.md): two-factor, the personal PIN and the
 * sign-in history, the way kalamari.arts and its siblings have them. Since
 * v1.12 (kalamari.arts' Docs/Admin_SignInMethods_121226.md) also Ways to sign
 * in, Fingerprint & Face ID and Text message (SMS).
 */
import type { Metadata } from "next";
import { headers } from "next/headers";
import { AdminPageHeader } from "@/components/admin/AdminBits";
import { SecurityPanel } from "@/components/admin/SecurityPanel";
import type { SignInSecurityData } from "@/components/admin/SignInSecurity";
import { requireDb } from "@/lib/db";
import { env, features } from "@/lib/env";
import { maskEmail } from "@/lib/login-codes";
import { PASSKEY_MAX, relyingParty } from "@/lib/passkeys";
import { readAdminSecurity, securityTablesReady } from "@/lib/security/admin-security";
import { recentSignIns } from "@/lib/login-history/server";
import { methodsSetUp, policyOf } from "@/lib/sign-in-policy-server";
import { isSmsConfigured, maskPhone, SMS_DAILY_LIMIT } from "@/lib/sms";

export const metadata: Metadata = { title: "Security" };
export const dynamic = "force-dynamic";

/** Ways to sign in, the devices and the phone, as the cards show them. */
async function signInSecurity(): Promise<SignInSecurityData> {
  const row = await readAdminSecurity();
  const rp = relyingParty(await headers());
  const passkeys = await requireDb().passkey.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, createdAt: true, lastUsedAt: true, backedUp: true, rpId: true },
  });
  return {
    policy: policyOf(row),
    ready: methodsSetUp(row, passkeys.length),
    emailHint: maskEmail(env.auth.adminEmail ?? ""),
    passkeys: passkeys.map((p) => ({
      id: p.id,
      name: p.name,
      createdAt: p.createdAt.toISOString(),
      lastUsedAt: p.lastUsedAt?.toISOString() ?? null,
      backedUp: p.backedUp,
      elsewhere: p.rpId !== rp.rpID,
    })),
    passkeyMax: PASSKEY_MAX,
    phoneHint: row?.phone ? maskPhone(row.phone) : null,
    phoneConfirmed: Boolean(row?.phone && row.phoneVerifiedAt),
    smsConfigured: isSmsConfigured(),
    smsDailyLimit: SMS_DAILY_LIMIT,
  };
}

export default async function SecurityPage() {
  // Connected but not yet `yarn db:push`ed: the panel says so instead of offering buttons that can't save.
  const ready = features.database && (await securityTablesReady());
  const security = ready ? await readAdminSecurity().catch(() => null) : null;
  const signIns = ready ? await recentSignIns(10).catch(() => []) : [];
  const signIn = ready ? await signInSecurity().catch(() => null) : null;
  return (
    <>
      <AdminPageHeader
        title="Security"
        description="What signing in asks for after the password, two-factor, Face ID / fingerprint, your personal PIN and phone, and every sign-in to this admin: when, how, from where and on what device."
      />
      <SecurityPanel
        email={env.auth.adminEmail ?? ""}
        initialTotpEnabled={Boolean(security?.totpEnabled)}
        initialPin={{ setAt: security?.pinSetAt?.toISOString() ?? null, lockedUntil: security?.pinLockedUntil?.toISOString() ?? null }}
        recentSignIns={signIns}
        databaseReady={ready}
        signIn={signIn}
      />
    </>
  );
}
