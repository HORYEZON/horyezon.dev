/**
 * /admin/login — the owner's sign-in.
 *
 * Until the admin account exists (AUTH_SECRET, ADMIN_EMAIL and
 * ADMIN_PASSWORD_HASH), this page explains how to create it instead of
 * showing a form nobody could use.
 *
 * v1.12: "Sign in with Face ID / fingerprint" is offered while one-tap is
 * switched on and a device was added on this address (lib/passkeys.ts); the
 * callbackUrl is kept to admin pages (lib/auth/safe-callback.ts).
 */
import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { Logo } from "@/components/brand/Logo";
import { safeCallback } from "@/lib/auth/safe-callback";
import { features } from "@/lib/env";
import { oneTapAvailable, relyingParty } from "@/lib/passkeys";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  const { callbackUrl } = await searchParams;
  // A database hiccup only hides the button: the password still signs in.
  const oneTap = await oneTapAvailable(relyingParty(await headers())).catch(() => false);

  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-16">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo size={48} />
          <h1 className="mt-5 text-2xl font-semibold tracking-tight">Admin</h1>
          <p className="mt-1 text-sm text-muted">horyezon.dev</p>
        </div>

        {features.admin ? (
          <div className="rounded-2xl border bg-panel/50 p-6">
            <LoginForm callbackUrl={safeCallback(callbackUrl)} oneTap={oneTap} />
          </div>
        ) : (
          <div className="rounded-2xl border bg-panel/50 p-6 text-sm">
            <h2 className="font-semibold">Set up the admin account</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-muted">
              <li>
                In the project folder, run <code className="rounded bg-raised px-1 font-mono text-xs">yarn admin:password</code> and choose a password (12+ characters).
              </li>
              <li>
                Put the lines it prints (<code className="font-mono text-xs">AUTH_SECRET</code>, <code className="font-mono text-xs">ADMIN_EMAIL</code>,{" "}
                <code className="font-mono text-xs">ADMIN_PASSWORD_HASH</code>) in <code className="font-mono text-xs">.env</code>, and in Vercel → Settings → Environment Variables.
              </li>
              <li>Restart the dev server (or redeploy), then come back here.</li>
            </ol>
          </div>
        )}

        <p className="mt-6 text-center text-xs text-subtle">
          <Link href="/" className="hover:text-fg">
            ← Back to the site
          </Link>
        </p>
      </div>
    </main>
  );
}
