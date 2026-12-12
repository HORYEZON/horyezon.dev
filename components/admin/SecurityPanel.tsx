/**
 * components/admin/SecurityPanel.tsx — Admin → Security (v1.10,
 * kalamari.arts' Docs/Admin_LoginSecurity_120626.md): kalamari.arts' Settings → Security,
 * in this admin's cards.
 *
 *  - Ways to sign in, Fingerprint & Face ID, Text message (SMS) (v1.12,
 *    components/admin/SignInSecurity.tsx): what the login asks for after the
 *    password, and the devices and phone two of those ways use.
 *  - Two-factor: start → scan → confirm a code → save the recovery codes.
 *    A new enrolment is held as pending, so starting it again never breaks
 *    the phone already set up until the new code checks out.
 *  - Personal PIN: set, change, remove (the password each time).
 *  - Sign-in history: the latest 10, and View all.
 */
"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Copy, KeyRound, ShieldCheck, ShieldOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { toast } from "@/components/admin/toast";
import { SignInList } from "@/components/admin/SignInList";
import { PasskeysCard, PhoneCard, WaysToSignInCard, type SignInSecurityData } from "@/components/admin/SignInSecurity";
import { PIN_LOCK_MINUTES, PIN_MAX_ATTEMPTS, PIN_MAX_DIGITS, pinProblem } from "@/lib/pin-rules";
import { whenLabel } from "@/lib/login-history/format";
import type { SignInRow } from "@/lib/login-history/server";

const CARD = "space-y-4 rounded-2xl border bg-panel/40 p-5";
const NOTE = "text-xs text-subtle";

async function call<T = Record<string, unknown>>(url: string, method: "POST" | "DELETE", body?: unknown): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    return res.ok ? { ok: true, data: data as T } : { ok: false, error: (data as { error?: string }).error ?? "Something went wrong." };
  } catch {
    return { ok: false, error: "Couldn't reach the server." };
  }
}

export function SecurityPanel({
  email,
  initialTotpEnabled,
  initialPin,
  recentSignIns,
  databaseReady,
  signIn,
}: {
  email: string;
  initialTotpEnabled: boolean;
  initialPin: { setAt: string | null; lockedUntil: string | null };
  recentSignIns: SignInRow[];
  databaseReady: boolean;
  /** v1.12: Ways to sign in, the devices and the phone; null until the database is ready. */
  signIn: SignInSecurityData | null;
}) {
  if (!databaseReady || !signIn) {
    return (
      <div role="status" className="rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm">
        Ways to sign in, two-factor, the personal PIN, Face ID / fingerprint, the phone and the sign-in history keep their settings in the
        database. Set <code>DATABASE_URL</code>, then run{" "}
        <code>yarn db:push</code> so it has their tables. Until then, signing in takes the password alone.
      </div>
    );
  }
  return (
    <div className="space-y-6 pb-16">
      <WaysToSignInCard data={signIn} />
      <TwoFactorCard email={email} initialEnabled={initialTotpEnabled} />
      <PasskeysCard data={signIn} />
      <PinCard initial={initialPin} />
      <PhoneCard data={signIn} />
      <section className={CARD} data-history-card="">
        <div className="flex items-center justify-between gap-3">
          <h2 className="kicker">Sign-in history</h2>
          <Link href="/admin/security/sign-ins" className="inline-flex items-center gap-1 text-xs text-accent-text hover:underline">
            View all <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </div>
        <p className={NOTE}>
          Every sign-in to the admin and every failed try: how, from where and on what device. The place comes from the connection&apos;s IP, so a
          VPN shows its own city. Times are PH time.
        </p>
        <SignInList rows={recentSignIns} />
      </section>
    </div>
  );
}

function TwoFactorCard({ email, initialEnabled }: { email: string; initialEnabled: boolean }) {
  // v1.12: Ways to sign in re-reads what's set up after each change.
  const router = useRouter();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [setup, setSetup] = useState<{ secret: string; qrCodeDataUrl: string } | null>(null);
  const [code, setCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  // Setting it up asks for the password too (v1.11), like turning it off.
  async function start(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await call<{ secret: string; qrCodeDataUrl: string }>("/api/admin/security/totp/setup", "POST", { password });
    setBusy(false);
    if (!result.ok) return void toast.error(result.error);
    setSetup(result.data);
    setPassword("");
  }

  async function confirm(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await call<{ recoveryCodes: string[] }>("/api/admin/security/totp/verify", "POST", { code });
    setBusy(false);
    if (!result.ok) return void toast.error(result.error);
    setRecoveryCodes(result.data.recoveryCodes);
    setEnabled(true);
    setSetup(null);
    setCode("");
    toast.success("Two-factor authentication is on.");
    router.refresh();
  }

  async function disable(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await call("/api/admin/security/totp/disable", "POST", { password });
    setBusy(false);
    if (!result.ok) return void toast.error(result.error);
    setEnabled(false);
    setPassword("");
    toast.success("Two-factor authentication is off.");
    router.refresh();
  }

  return (
    <section className={CARD} data-totp-card="">
      <h2 className="kicker">Two-factor authentication</h2>
      <div className="flex items-start gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${enabled ? "bg-ok/10 text-ok" : "bg-raised text-subtle"}`}>
          {enabled ? <ShieldCheck size={19} /> : <ShieldOff size={19} />}
        </span>
        <div>
          <p className="text-sm font-medium">{enabled ? "Two-factor authentication is on" : "Two-factor authentication is off"}</p>
          <p className={`mt-1 max-w-lg ${NOTE}`}>
            {enabled
              ? `The authenticator app for ${email} is set up. Ways to sign in above says where it's asked for.`
              : "A code from an authenticator app (Google Authenticator, 1Password, Authy), for Ways to sign in above."}
          </p>
        </div>
      </div>

      {recoveryCodes ? (
        <div className="space-y-3">
          <p role="status" className="rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm">
            Save these 10 recovery codes somewhere safe. Each one signs in once if you lose your phone. <strong>They won&apos;t be shown again.</strong>
          </p>
          <ul className="grid grid-cols-2 gap-2 font-mono text-sm" data-recovery-codes="">
            {recoveryCodes.map((c) => (
              <li key={c} className="rounded-lg bg-raised px-3 py-2 text-center">
                {c}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void navigator.clipboard?.writeText(recoveryCodes.join("\n")).then(() => toast.success("Copied."))}>
              <Copy size={14} /> Copy codes
            </Button>
            <Button onClick={() => setRecoveryCodes(null)}>I&apos;ve saved them</Button>
          </div>
        </div>
      ) : setup ? (
        <form onSubmit={confirm} className="space-y-3">
          <p className="text-sm">
            Scan this with your authenticator app. <strong>Two phones?</strong> Scan it on both now: setting up again later makes a new code that the
            other phone won&apos;t have.
          </p>
          <Image src={setup.qrCodeDataUrl} alt="QR code for your authenticator app" width={176} height={176} unoptimized className="rounded-xl border bg-white p-2" />
          <p className={NOTE}>
            Can&apos;t scan? Enter this key: <code className="break-all font-mono text-fg">{setup.secret}</code>
          </p>
          <div className="flex max-w-sm flex-col gap-2 sm:flex-row">
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              pattern="\d{6}"
              aria-label="The 6-digit code from your app"
              placeholder="123456"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className="admin-input font-mono tracking-[0.3em]"
            />
            <Button type="submit" disabled={busy || code.length !== 6} className="shrink-0">
              Confirm
            </Button>
            <Button variant="ghost" onClick={() => setSetup(null)} className="shrink-0">
              Cancel
            </Button>
          </div>
        </form>
      ) : enabled ? (
        <form onSubmit={disable} className="flex max-w-md flex-col gap-2 sm:flex-row">
          <input type="password" autoComplete="current-password" required placeholder="Your password" aria-label="Your password" value={password} onChange={(e) => setPassword(e.target.value)} className="admin-input" />
          <Button type="submit" variant="secondary" disabled={busy || !password} className="shrink-0">
            Turn off
          </Button>
        </form>
      ) : (
        <form onSubmit={start} className="flex max-w-md flex-col gap-2 sm:flex-row" data-totp-setup-password="">
          <input type="password" autoComplete="current-password" required placeholder="Your password" aria-label="Your password" value={password} onChange={(e) => setPassword(e.target.value)} className="admin-input" />
          <Button type="submit" disabled={busy || !password} className="shrink-0">
            {busy ? "Starting…" : "Turn on two-factor"}
          </Button>
        </form>
      )}
    </section>
  );
}

function PinCard({ initial }: { initial: { setAt: string | null; lockedUntil: string | null } }) {
  const router = useRouter();
  const [setAt, setSetAt] = useState(initial.setAt);
  const [mode, setMode] = useState<"idle" | "set" | "remove">("idle");
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const problem = pin ? pinProblem(pin) : null;
  const mismatch = confirm.length > 0 && confirm !== pin;
  const locked = initial.lockedUntil && new Date(initial.lockedUntil).getTime() > Date.now();

  function close() {
    setMode("idle");
    setPin("");
    setConfirm("");
    setPassword("");
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await call<{ pinSetAt: string }>("/api/admin/security/pin", "POST", { pin, password });
    setBusy(false);
    if (!result.ok) return void toast.error(result.error);
    toast.success(setAt ? "Personal PIN changed." : "Personal PIN set.");
    setSetAt(result.data.pinSetAt ?? new Date().toISOString());
    close();
    router.refresh();
  }

  async function remove(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await call("/api/admin/security/pin", "DELETE", { password });
    setBusy(false);
    if (!result.ok) return void toast.error(result.error);
    toast.success("Personal PIN removed.");
    setSetAt(null);
    close();
    router.refresh();
  }

  return (
    <section className={CARD} data-pin-card="">
      <h2 className="kicker">Personal PIN</h2>
      <div className="flex items-start gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${setAt ? "bg-ok/10 text-ok" : "bg-raised text-subtle"}`}>
          <KeyRound size={19} />
        </span>
        <div>
          <p className="text-sm font-medium">{setAt ? "A personal PIN is set" : "No personal PIN yet"}</p>
          <p className={`mt-1 max-w-lg ${NOTE}`}>
            6 to {PIN_MAX_DIGITS} digits, asked after the password (never in place of it): as the second layer, or under Try another way, as
            Ways to sign in above says. {PIN_MAX_ATTEMPTS} wrong PINs lock it for {PIN_LOCK_MINUTES} minutes, and every sign-in with it is
            emailed to you.
          </p>
          {setAt && <p className={`mt-1 ${NOTE}`}>Set {whenLabel(setAt)} (PH time)</p>}
          {locked && setAt && <p className="mt-1 text-xs text-down">Locked after {PIN_MAX_ATTEMPTS} wrong tries until {whenLabel(initial.lockedUntil!)}.</p>}
        </div>
      </div>

      {mode === "idle" ? (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setMode("set")}>{setAt ? "Change PIN" : "Set a PIN"}</Button>
          {setAt && (
            <Button variant="secondary" onClick={() => setMode("remove")}>
              Remove PIN
            </Button>
          )}
        </div>
      ) : mode === "set" ? (
        <form onSubmit={save} className="max-w-xs space-y-3">
          <div>
            <label htmlFor="new-pin" className="mb-1.5 block text-sm font-medium">
              New PIN
            </label>
            <input id="new-pin" type="password" inputMode="numeric" autoComplete="new-password" maxLength={PIN_MAX_DIGITS} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} placeholder="••••••" className="admin-input font-mono tracking-[0.3em]" />
            {problem && <p className="mt-1 text-xs text-down">{problem}</p>}
          </div>
          <div>
            <label htmlFor="confirm-pin" className="mb-1.5 block text-sm font-medium">
              The same PIN again
            </label>
            <input id="confirm-pin" type="password" inputMode="numeric" autoComplete="new-password" maxLength={PIN_MAX_DIGITS} value={confirm} onChange={(e) => setConfirm(e.target.value.replace(/\D/g, ""))} placeholder="••••••" className="admin-input font-mono tracking-[0.3em]" />
            {mismatch && <p className="mt-1 text-xs text-down">The two PINs don&apos;t match.</p>}
          </div>
          <div>
            <label htmlFor="pin-password" className="mb-1.5 block text-sm font-medium">
              Your password
            </label>
            <input id="pin-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="admin-input" />
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={busy || !pin || Boolean(problem) || pin !== confirm || !password}>
              {busy ? "Saving…" : setAt ? "Change PIN" : "Save PIN"}
            </Button>
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={remove} className="flex max-w-md flex-col gap-2 sm:flex-row">
          <input id="remove-pin-password" type="password" autoComplete="current-password" required placeholder="Your password" aria-label="Your password" value={password} onChange={(e) => setPassword(e.target.value)} className="admin-input" />
          <Button type="submit" variant="secondary" disabled={busy || !password} className="shrink-0">
            {busy ? "Removing…" : "Remove PIN"}
          </Button>
          <Button variant="ghost" onClick={close} className="shrink-0">
            Cancel
          </Button>
        </form>
      )}
    </section>
  );
}
