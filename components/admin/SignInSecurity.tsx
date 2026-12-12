/**
 * components/admin/SignInSecurity.tsx — Admin → Security's Ways to sign in,
 * Fingerprint & Face ID and Text message (SMS) cards (v1.12, kalamari.arts'
 * Docs/Admin_SignInMethods_121226.md §3). Ported from kalamari.arts'
 * SignInMethodsCard, PasskeysCard and PhoneCard, in this admin's cards, with
 * the first section only (no Google / Facebook here).
 *
 *  - Ways to sign in: the second layer after the password, the other ways
 *    "Try another way" offers, and one-tap Face ID / fingerprint.
 *  - Fingerprint & Face ID: this device's passkey, added with the password
 *    and the device's prompt; rename, remove.
 *  - Text message (SMS): a Philippine mobile, confirmed with a texted code.
 *
 * Every change asks for the password; the server checks it all again. After
 * each one the page re-reads its data (router.refresh()), so what's set up
 * stays true on every card.
 */
"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, Fingerprint, Lock, MessageSquareText, Pencil, X } from "lucide-react";
import { browserSupportsWebAuthn, platformAuthenticatorIsAvailable, startRegistration, WebAuthnError } from "@simplewebauthn/browser";
import { Button } from "@/components/ui/Button";
import { AdminSelect } from "@/components/admin/AdminSelect";
import { Switch } from "@/components/admin/FieldInput";
import { toast } from "@/components/admin/toast";
import { isInAppBrowser } from "@/lib/in-app-browser";
import { whenLabel } from "@/lib/login-history/format";
import { collectDeviceHints } from "@/lib/login-history/hints-client";
import {
  METHOD_NAMES,
  SIGN_IN_METHODS,
  signInPolicyProblem,
  type MethodsSetUp,
  type SecondLayer,
  type SignInMethod,
  type SignInPolicy,
} from "@/lib/sign-in-policy";

const CARD = "space-y-4 rounded-2xl border bg-panel/40 p-5";
const NOTE = "text-xs text-subtle";
const LABEL = "mb-1.5 block text-sm font-medium";

type Result<T> = { ok: true; data: T } | { ok: false; error: string; body: Record<string, unknown> };

async function call<T = Record<string, unknown>>(url: string, method: "POST" | "PUT" | "PATCH" | "DELETE", body?: unknown): Promise<Result<T>> {
  try {
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return res.ok ? { ok: true, data: data as T } : { ok: false, error: (data.error as string) ?? "Something went wrong.", body: data };
  } catch {
    return { ok: false, error: "Couldn't reach the server.", body: {} };
  }
}

/** The password box every change asks for. */
function PasswordField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <input id={id} type="password" autoComplete="current-password" value={value} onChange={(e) => onChange(e.target.value)} className="admin-input" />
    </div>
  );
}

function ConfirmButtons({ busy, ready, action, onCancel }: { busy: boolean; ready: boolean; action: string; onCancel: () => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="submit" disabled={busy || !ready}>
        {busy ? "Working…" : action}
      </Button>
      <Button variant="ghost" onClick={onCancel}>
        Cancel
      </Button>
    </div>
  );
}

// ── The page's data ───────────────────────────────────────────────────

export interface PasskeyRow {
  id: string;
  name: string;
  createdAt: string;
  lastUsedAt: string | null;
  backedUp: boolean;
  /** Added on another address of the site: it only works there. */
  elsewhere: boolean;
}

export interface SignInSecurityData {
  policy: SignInPolicy;
  ready: MethodsSetUp;
  emailHint: string;
  passkeys: PasskeyRow[];
  passkeyMax: number;
  phoneHint: string | null;
  phoneConfirmed: boolean;
  smsConfigured: boolean;
  smsDailyLimit: number;
}

// ── Ways to sign in ───────────────────────────────────────────────────

function notReadyHint(method: SignInMethod): string {
  switch (method) {
    case "authenticator":
      return "Turn on two-factor below first";
    case "pin":
      return "Set a personal PIN below first";
    case "passkey":
      return "Add a device below first";
    case "sms":
      return "Add and confirm a phone number below first";
    case "email":
      return "Email isn't set up yet (GMAIL_USER and GMAIL_APP_PASSWORD)";
  }
}

/** What the card shows and saves: no other ways under "None", none that aren't ready (sign-in skips those anyway), never the layer twice. */
function shown(policy: SignInPolicy, ready: MethodsSetUp): SignInPolicy {
  const { layer, others, oneTapPasskey } = policy.password;
  return {
    password: {
      layer,
      others: layer === "none" ? [] : SIGN_IN_METHODS.filter((m) => m !== layer && others.includes(m) && ready[m]),
      oneTapPasskey: oneTapPasskey && ready.passkey,
    },
  };
}

export function WaysToSignInCard({ data }: { data: SignInSecurityData }) {
  const router = useRouter();
  const current = useMemo(() => shown(data.policy, data.ready), [data.policy, data.ready]);
  const [draft, setDraft] = useState(current);
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(current);
  const problem = signInPolicyProblem(draft, data.ready);
  const s = draft.password;

  // The page re-read its data (a method set up or removed on another card):
  // keep an unsaved edit, otherwise follow what the server now says.
  const currentKey = JSON.stringify(current);
  useEffect(() => {
    setDraft((d) => (confirming ? shown(d, data.ready) : (JSON.parse(currentKey) as SignInPolicy)));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the server's answer changes
  }, [currentKey]);

  function setLayer(layer: SecondLayer) {
    setDraft((d) => ({ password: { ...d.password, layer, others: layer === "none" ? [] : d.password.others.filter((m) => m !== layer) } }));
  }

  function toggleOther(method: SignInMethod) {
    setDraft((d) => {
      const on = d.password.others.includes(method);
      const others = on ? d.password.others.filter((m) => m !== method) : SIGN_IN_METHODS.filter((m) => m === method || d.password.others.includes(m));
      return { password: { ...d.password, others } };
    });
  }

  function close() {
    setConfirming(false);
    setPassword("");
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    const result = await call("/api/admin/security/sign-in-policy", "PUT", { policy: draft, password });
    setSaving(false);
    if (!result.ok) return void toast.error(result.error);
    close();
    toast.success("Ways to sign in saved.");
    router.refresh();
  }

  return (
    <section className={CARD} data-sign-in-methods="">
      <h2 className="kicker">Ways to sign in</h2>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-raised text-subtle">
          <Lock size={19} />
        </span>
        <div>
          <p className="text-sm font-medium">After your email and password</p>
          <p className={`mt-1 max-w-lg ${NOTE}`}>
            Pick one second layer, and the other ways &ldquo;Try another way&rdquo; offers when it isn&apos;t at hand. Each other way you switch on
            is one more way in, so keep only the ones you use.
          </p>
        </div>
      </div>

      <div className="max-w-sm">
        <label htmlFor="sign-in-layer" className={LABEL}>
          Second layer
        </label>
        <AdminSelect id="sign-in-layer" value={s.layer} onChange={(e) => setLayer(e.target.value as SecondLayer)}>
          <option value="none">None</option>
          {SIGN_IN_METHODS.map((m) => (
            <option key={m} value={m} disabled={!data.ready[m] && s.layer !== m}>
              {METHOD_NAMES[m]}
              {data.ready[m] ? "" : " (set up first)"}
            </option>
          ))}
        </AdminSelect>
        {s.layer === "none" && <p className="mt-2 text-xs text-warn">Anyone who has your password signs straight in.</p>}
      </div>

      <div>
        <p className={LABEL}>Try another way</p>
        {s.layer === "none" ? (
          <p className={NOTE}>Pick a second layer first.</p>
        ) : (
          <ul className="max-w-lg space-y-2">
            {SIGN_IN_METHODS.filter((m) => m !== s.layer).map((m) => {
              const ok = data.ready[m];
              return (
                <li key={m} className="flex items-center justify-between gap-3" data-other={m}>
                  <div className="min-w-0">
                    <p className={`text-sm ${ok ? "" : "text-subtle"}`}>{METHOD_NAMES[m]}</p>
                    {!ok && <p className={NOTE}>{notReadyHint(m)}</p>}
                  </div>
                  <Switch id={`other-${m}`} checked={s.others.includes(m)} disabled={!ok} label={`${METHOD_NAMES[m]} under Try another way`} onChange={() => toggleOther(m)} />
                </li>
              );
            })}
          </ul>
        )}
        {s.layer !== "none" && data.ready.recovery && <p className={`mt-2 ${NOTE}`}>Your recovery codes work here too while any are left.</p>}
      </div>

      <div className="flex max-w-lg items-center justify-between gap-3 border-t pt-4" data-one-tap-setting="">
        <div className="flex min-w-0 items-start gap-2">
          <Fingerprint size={16} className="mt-0.5 shrink-0 text-subtle" aria-hidden="true" />
          <div>
            <p className="text-sm">One-tap Face ID / fingerprint</p>
            <p className={NOTE}>
              {data.ready.passkey ? "“Sign in with Face ID / fingerprint” on the login page: no password, no second layer." : "Add a device below first."}
            </p>
          </div>
        </div>
        <Switch
          id="one-tap"
          checked={s.oneTapPasskey}
          disabled={!data.ready.passkey}
          label="One-tap Face ID / fingerprint on the login page"
          onChange={(on) => setDraft((d) => ({ password: { ...d.password, oneTapPasskey: on } }))}
        />
      </div>

      {(dirty || confirming) && (
        <div className="space-y-3 border-t pt-4">
          {problem && <p className="text-xs text-down">{problem}</p>}
          {!confirming ? (
            <div className="flex flex-wrap gap-2">
              <Button disabled={Boolean(problem)} onClick={() => setConfirming(true)}>
                Save changes
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setDraft(current);
                  close();
                }}
              >
                Undo
              </Button>
            </div>
          ) : (
            <form onSubmit={save} className="max-w-xs space-y-3" data-sign-in-confirm="">
              <PasswordField id="sign-in-methods-password" label="Your password, to save" value={password} onChange={setPassword} />
              <ConfirmButtons busy={saving} ready={!problem && password.length > 0} action="Save" onCancel={close} />
            </form>
          )}
        </div>
      )}
    </section>
  );
}

// ── Fingerprint & Face ID ─────────────────────────────────────────────

/** Why this browser can't add a device, or null. */
async function unsupportedReason(): Promise<string | null> {
  if (isInAppBrowser()) return "Facebook's and Instagram's in-app browsers can't use Face ID or fingerprint. Open this page in Safari or Chrome.";
  if (!browserSupportsWebAuthn()) return "This browser can't use Face ID or fingerprint.";
  if (!(await platformAuthenticatorIsAvailable())) {
    return "This device has no fingerprint or face unlock the browser can use. Add your phone, or a laptop with Touch ID or Windows Hello.";
  }
  return null;
}

function addError(error: unknown): string {
  // SimpleWebAuthn keeps the browser's error name and adds its own code.
  const code = error instanceof WebAuthnError ? error.code : "";
  const name = error instanceof Error ? error.name : "";
  if (code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED" || name === "InvalidStateError") return "This device is already added.";
  if (code === "ERROR_CEREMONY_ABORTED" || name === "NotAllowedError" || name === "AbortError") return "The fingerprint or face prompt was cancelled. Try again.";
  return "This device couldn't add Face ID / fingerprint. Try again, or try another device.";
}

export function PasskeysCard({ data }: { data: SignInSecurityData }) {
  const router = useRouter();
  const rows = data.passkeys;
  const [unsupported, setUnsupported] = useState<string | null>(null);
  const [mode, setMode] = useState<"idle" | "add" | { remove: string }>("idle");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    void unsupportedReason().then(setUnsupported);
  }, []);

  function close() {
    setMode("idle");
    setPassword("");
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const options = await call<{ options: Parameters<typeof startRegistration>[0]["optionsJSON"] }>("/api/admin/security/passkeys/register/options", "POST", { password });
      if (!options.ok) return void toast.error(options.error);
      let response;
      try {
        response = await startRegistration({ optionsJSON: options.data.options });
      } catch (error) {
        return void toast.error(addError(error));
      }
      const hints = await collectDeviceHints().catch(() => null);
      const saved = await call("/api/admin/security/passkeys/register/verify", "POST", { response, ...(hints ? { device: JSON.stringify(hints) } : {}) });
      if (!saved.ok) return void toast.error(saved.error);
      close();
      toast.success("Face ID / fingerprint added.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove(event: FormEvent, id: string) {
    event.preventDefault();
    setBusy(true);
    const result = await call<{ oneTapTurnedOff: boolean }>(`/api/admin/security/passkeys/${id}`, "DELETE", { password });
    setBusy(false);
    if (!result.ok) return void toast.error(result.error);
    close();
    toast.success(result.data.oneTapTurnedOff ? "Device removed, and one-tap Face ID is off." : "Device removed.");
    router.refresh();
  }

  async function rename(event: FormEvent) {
    event.preventDefault();
    if (!renaming) return;
    const result = await call(`/api/admin/security/passkeys/${renaming.id}`, "PATCH", { name: renaming.name });
    if (!result.ok) return void toast.error(result.error);
    setRenaming(null);
    router.refresh();
  }

  const confirmForm = (onSubmit: (e: FormEvent) => void, label: string, action: string) => (
    <form onSubmit={onSubmit} className="max-w-xs space-y-3" data-passkey-confirm="">
      <PasswordField id="passkey-password" label={label} value={password} onChange={setPassword} />
      <ConfirmButtons busy={busy} ready={password.length > 0} action={action} onCancel={close} />
    </form>
  );

  return (
    <section className={CARD} data-passkeys-card="">
      <h2 className="kicker">Fingerprint &amp; Face ID</h2>
      <div className="flex items-start gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${rows.length ? "bg-ok/10 text-ok" : "bg-raised text-subtle"}`}>
          <Fingerprint size={19} />
        </span>
        <div>
          <p className="text-sm font-medium">
            {rows.length === 0 ? "No devices yet" : `${rows.length} ${rows.length === 1 ? "device signs" : "devices sign"} in with a fingerprint or face`}
          </p>
          <p className={`mt-1 max-w-lg ${NOTE}`}>
            Add the phone or laptop you sign in on, then choose where it&apos;s used in Ways to sign in. The fingerprint or face never leaves the
            device: the site keeps a public key only. A device added on this address of the site works on this address only.
          </p>
        </div>
      </div>

      {rows.length > 0 && (
        <ul className="divide-y border-y" data-passkey-list="">
          {rows.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3" data-passkey={p.id}>
              <div className="min-w-0">
                {renaming?.id === p.id ? (
                  <form onSubmit={rename} className="flex items-center gap-2">
                    <input aria-label="Device name" value={renaming.name} maxLength={60} onChange={(e) => setRenaming({ id: p.id, name: e.target.value })} className="admin-input" autoFocus />
                    <Button type="submit" variant="secondary" aria-label="Save the name">
                      <Check size={15} aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" aria-label="Cancel" onClick={() => setRenaming(null)}>
                      <X size={15} aria-hidden="true" />
                    </Button>
                  </form>
                ) : (
                  <p className="flex items-center gap-2 text-sm">
                    <span className="truncate">{p.name}</span>
                    {p.backedUp && (
                      <span className="rounded-full bg-raised px-2 py-0.5 text-[11px] text-subtle" title="Saved to your iCloud Keychain or Google account: your other devices on that account can use it too.">
                        Synced
                      </span>
                    )}
                  </p>
                )}
                <p className={`mt-0.5 ${NOTE}`}>
                  Added {whenLabel(p.createdAt)}
                  {p.lastUsedAt ? ` · last used ${whenLabel(p.lastUsedAt)}` : " · not used yet"}
                </p>
                {p.elsewhere && <p className="mt-0.5 text-xs text-warn">Added on another address of the site: it works there only.</p>}
              </div>
              {mode === "idle" && renaming?.id !== p.id && (
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={() => setRenaming({ id: p.id, name: p.name })}>
                    <Pencil size={13} aria-hidden="true" /> Rename
                  </Button>
                  <Button variant="secondary" onClick={() => setMode({ remove: p.id })}>
                    Remove
                  </Button>
                </div>
              )}
              {typeof mode === "object" && mode.remove === p.id && <div className="w-full">{confirmForm((e) => void remove(e, p.id), "Your password, to remove it", "Remove")}</div>}
            </li>
          ))}
        </ul>
      )}

      {mode === "idle" && (
        <div className="space-y-2">
          <Button disabled={Boolean(unsupported) || rows.length >= data.passkeyMax} onClick={() => setMode("add")}>
            <Fingerprint size={15} aria-hidden="true" /> Add this device
          </Button>
          {unsupported && <p className="text-xs text-warn">{unsupported}</p>}
          {rows.length >= data.passkeyMax && <p className={NOTE}>That&apos;s {data.passkeyMax} devices, the most. Remove one to add another.</p>}
        </div>
      )}
      {mode === "add" && confirmForm((e) => void add(e), "Your password, to add this device", "Continue")}
    </section>
  );
}

// ── Text message (SMS) ────────────────────────────────────────────────

export function PhoneCard({ data }: { data: SignInSecurityData }) {
  const router = useRouter();
  const { phoneHint, phoneConfirmed: confirmed } = data;
  const [mode, setMode] = useState<"idle" | "add" | "remove">("idle");
  const [number, setNumber] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  function close() {
    setMode("idle");
    setNumber("");
    setPassword("");
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await call<{ phoneHint: string; sent: boolean; expiresInMinutes?: number; error?: string; retryAfterSec?: number }>("/api/admin/security/phone", "POST", {
      phone: number,
      password,
    });
    setBusy(false);
    if (!result.ok) return void toast.error(result.error);
    close();
    setCode("");
    if (result.data.sent) {
      setNotice(`We texted a code to ${result.data.phoneHint}. It works for ${result.data.expiresInMinutes} minutes.`);
      setResendIn(60);
    } else {
      setNotice("");
      toast.error(result.data.error || "The text couldn't be sent. Text the code again in a moment.");
      if (typeof result.data.retryAfterSec === "number") setResendIn(result.data.retryAfterSec);
    }
    router.refresh();
  }

  async function resend() {
    setBusy(true);
    const result = await call<{ expiresInMinutes: number }>("/api/admin/security/phone/verify", "POST", { resend: true });
    setBusy(false);
    if (!result.ok) {
      if (typeof result.body.retryAfterSec === "number") setResendIn(result.body.retryAfterSec);
      return void toast.error(result.error);
    }
    setNotice(`We texted a new code to ${phoneHint}. It works for ${result.data.expiresInMinutes} minutes.`);
    setResendIn(60);
  }

  async function verify(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await call("/api/admin/security/phone/verify", "POST", { code });
    setBusy(false);
    setCode("");
    if (!result.ok) return void toast.error(result.error);
    setNotice("");
    toast.success("Phone number confirmed.");
    router.refresh();
  }

  async function remove(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await call("/api/admin/security/phone", "DELETE", { password });
    setBusy(false);
    if (!result.ok) return void toast.error(result.error);
    setNotice("");
    close();
    toast.success("Phone number removed.");
    router.refresh();
  }

  return (
    <section className={CARD} data-phone-card="">
      <h2 className="kicker">Text message (SMS)</h2>
      <div className="flex items-start gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${confirmed ? "bg-ok/10 text-ok" : "bg-raised text-subtle"}`}>
          <MessageSquareText size={19} />
        </span>
        <div>
          <p className="text-sm font-medium" data-phone-status={phoneHint ? (confirmed ? "confirmed" : "unconfirmed") : "none"}>
            {!phoneHint ? "No phone number yet" : confirmed ? `${phoneHint} gets sign-in codes by text` : `${phoneHint} isn't confirmed yet`}
          </p>
          <p className={`mt-1 max-w-lg ${NOTE}`}>
            A 6-digit code texted to your phone when you sign in. Philippine mobile numbers only; choose where it&apos;s used in Ways to sign in.
            Up to {data.smsDailyLimit} texts a day.
          </p>
          {!data.smsConfigured && (
            <p className="mt-1 text-xs text-warn" data-sms-off="">
              Text messages aren&apos;t set up yet: the site needs SEMAPHORE_API_KEY first.
            </p>
          )}
        </div>
      </div>

      {/* Saved, not confirmed: the code texted to it. */}
      {phoneHint && !confirmed && mode === "idle" && (
        <form onSubmit={verify} className="max-w-xs space-y-2" data-phone-verify="">
          <label htmlFor="phone-code" className={LABEL}>
            Code from the text
          </label>
          <input
            id="phone-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            className="admin-input font-mono tracking-[0.3em]"
            placeholder="000000"
          />
          {notice && (
            <p className={NOTE} aria-live="polite">
              {notice}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={busy || code.length !== 6}>
              {busy ? "Working…" : "Confirm"}
            </Button>
            <button type="button" onClick={() => void resend()} disabled={busy || resendIn > 0 || !data.smsConfigured} className="text-xs text-accent-text underline underline-offset-4 disabled:opacity-50">
              {resendIn > 0 ? `Text a new code in ${resendIn} s` : "Text the code again"}
            </button>
          </div>
        </form>
      )}

      {mode === "idle" && (
        <div className="flex flex-wrap gap-2">
          <Button disabled={!data.smsConfigured} onClick={() => setMode("add")}>
            <MessageSquareText size={15} aria-hidden="true" /> {phoneHint ? "Change number" : "Add a number"}
          </Button>
          {phoneHint && (
            <Button variant="secondary" onClick={() => setMode("remove")}>
              Remove
            </Button>
          )}
        </div>
      )}

      {mode === "add" && (
        <form onSubmit={(e) => void add(e)} className="max-w-xs space-y-3" data-phone-add="">
          <div>
            <label htmlFor="phone-number" className={LABEL}>
              Mobile number
            </label>
            <input
              id="phone-number"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={20}
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              className="admin-input"
              placeholder="0917 123 4567"
            />
          </div>
          <PasswordField id="phone-password" label="Your password, to add it" value={password} onChange={setPassword} />
          <ConfirmButtons busy={busy} ready={number.trim().length >= 10 && password.length > 0} action="Text me a code" onCancel={close} />
        </form>
      )}

      {mode === "remove" && (
        <form onSubmit={(e) => void remove(e)} className="max-w-xs space-y-3" data-phone-remove="">
          <PasswordField id="phone-password" label="Your password, to remove it" value={password} onChange={setPassword} />
          <ConfirmButtons busy={busy} ready={password.length > 0} action="Remove" onCancel={close} />
        </form>
      )}
    </section>
  );
}
