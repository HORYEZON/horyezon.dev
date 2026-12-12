/**
 * app/admin/(auth)/login/LoginForm.tsx — email + password, then (v1.10) the
 * second step when two-factor is on, all posted to the loginAction server
 * action. useActionState shows its answer.
 *
 * The first step asks /api/auth/check-password whether a code is needed and
 * which other ways in the admin has (kalamari.arts' Docs/Admin_LoginSecurity_120626.md):
 * "Try another way" emails a code, and after three wrong codes "Use personal
 * PIN instead" appears when a PIN is set. auth.ts checks everything again.
 *
 * The email is a controlled field on purpose: React 19 resets a form's
 * uncontrolled fields after every action, so a wrong password would
 * otherwise wipe the email too. The password is cleared, as it should be —
 * except on the second step, where the form keeps it to send again.
 */
"use client";

import { KeyRound, LogIn, Mail, Smartphone } from "lucide-react";
import { useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { collectDeviceHints } from "@/lib/login-history/hints-client";
import { CODE_FAILURES_BEFORE_PIN, PIN_MAX_DIGITS } from "@/lib/pin-rules";
import { loginAction } from "../../actions";

type Step = "password" | "code" | "email" | "pin";

const ALERT = "rounded-lg border border-down/40 bg-down/10 px-3 py-2 text-sm text-fg";
const WAY = "flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm hover:bg-raised";

export function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  const [state, action, pending] = useActionState(loginAction, null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [step, setStep] = useState<Step>("password");
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [options, setOptions] = useState({ pinAvailable: false, emailCodeAvailable: false, emailHint: "" });
  const [codeFailures, setCodeFailures] = useState(0);
  const [showOtherWays, setShowOtherWays] = useState(false);
  const [emailNotice, setEmailNotice] = useState("");
  const [emailSending, setEmailSending] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [device, setDevice] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  // Set while the password step hands over to the action itself (no second
  // step), so that submit isn't caught again by onPasswordStep.
  const passThrough = useRef(false);
  const pinOffered = options.pinAvailable && codeFailures >= CODE_FAILURES_BEFORE_PIN;

  useEffect(() => {
    void collectDeviceHints().then((hints) => setDevice(JSON.stringify(hints)));
  }, []);

  // Each answer from the action: a wrong code counts toward the PIN offer.
  useEffect(() => {
    if (!state) return;
    if (state.code === "totp_required") setStep("code");
    if (state.code === "invalid_code") setCodeFailures((n) => n + 1);
  }, [state]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  async function onPasswordStep(event: FormEvent<HTMLFormElement>) {
    if (step !== "password") return;
    if (passThrough.current) {
      passThrough.current = false;
      return;
    }
    event.preventDefault();
    setChecking(true);
    setNotice(null);
    try {
      const res = await fetch("/api/auth/check-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(data.error || "That email and password don't match.");
        return;
      }
      if (data.totpRequired) {
        setOptions({ pinAvailable: Boolean(data.pinAvailable), emailCodeAvailable: Boolean(data.emailCodeAvailable), emailHint: data.emailHint ?? "" });
        setStep("code");
        return;
      }
      // No second step: sign in with the password alone.
      passThrough.current = true;
      formRef.current?.requestSubmit();
    } finally {
      setChecking(false);
    }
  }

  async function sendEmailCode() {
    setEmailSending(true);
    setNotice(null);
    try {
      const res = await fetch("/api/auth/email-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (typeof data.retryAfterSec === "number") setResendIn(data.retryAfterSec);
      if (!res.ok) {
        setNotice(data.error || "Couldn't send a code right now.");
        return;
      }
      setEmailNotice(`We emailed a code to ${data.sentTo}. It works for ${data.expiresInMinutes} minutes.`);
      setResendIn(60);
    } finally {
      setEmailSending(false);
    }
  }

  function choose(next: Step) {
    setStep(next);
    setShowOtherWays(false);
    setNotice(null);
    if (next === "email" && !emailNotice) void sendEmailCode();
  }

  function back() {
    setStep("password");
    setCodeFailures(0);
    setShowOtherWays(false);
    setEmailNotice("");
    setNotice(null);
  }

  const passwordStep = step === "password";
  // An answer only belongs to the step it came from: a wrong-password line mustn't show on the code step.
  const error = notice ?? (state && !(passwordStep && state.code === "totp_required") ? state.error : null);

  return (
    <form ref={formRef} action={action} onSubmit={onPasswordStep} className="space-y-4">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <input type="hidden" name="device" value={device} />
      {passwordStep ? (
        <>
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-medium">
              Email
            </label>
            <input id="email" name="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className="admin-input" />
          </div>
          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-medium">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="admin-input"
            />
          </div>
        </>
      ) : (
        <div>
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="password" value={password} />
          {step === "code" && (
            <>
              <label htmlFor="code" className="mb-1.5 block text-sm font-medium">
                Authenticator or recovery code
              </label>
              <input id="code" name="code" autoComplete="one-time-code" autoFocus required placeholder="000000" className="admin-input text-center font-mono tracking-[0.3em]" />
            </>
          )}
          {step === "email" && (
            <>
              <label htmlFor="email-code" className="mb-1.5 block text-sm font-medium">
                Code from your email
              </label>
              <input id="email-code" name="emailCode" inputMode="numeric" autoComplete="one-time-code" autoFocus required maxLength={6} placeholder="000000" className="admin-input text-center font-mono tracking-[0.3em]" />
              <p className="mt-2 text-xs text-subtle" aria-live="polite">
                {emailSending ? "Sending a code…" : emailNotice}
              </p>
              <button type="button" onClick={() => void sendEmailCode()} disabled={emailSending || resendIn > 0} className="text-xs text-accent-text underline underline-offset-4 disabled:opacity-50">
                {resendIn > 0 ? `Send a new code in ${resendIn} s` : "Send a new code"}
              </button>
            </>
          )}
          {step === "pin" && (
            <>
              <label htmlFor="pin" className="mb-1.5 block text-sm font-medium">
                Personal PIN
              </label>
              <input id="pin" name="pin" type="password" inputMode="numeric" autoComplete="off" autoFocus required maxLength={PIN_MAX_DIGITS} placeholder="••••••" className="admin-input text-center font-mono tracking-[0.3em]" />
              <p className="mt-2 text-xs text-subtle">The 6 to 8 digits you set under Admin → Security.</p>
            </>
          )}

          {step === "code" && pinOffered && (
            <Button type="button" variant="secondary" onClick={() => choose("pin")} className="mt-3 w-full">
              <KeyRound size={15} /> Use personal PIN instead
            </Button>
          )}

          <div className="mt-3">
            <button type="button" onClick={() => setShowOtherWays((open) => !open)} aria-expanded={showOtherWays} className="text-xs text-accent-text underline underline-offset-4">
              Try another way
            </button>
            {showOtherWays && (
              <ul className="mt-2 space-y-1.5" data-other-ways="">
                {step !== "code" && (
                  <li>
                    <button type="button" onClick={() => choose("code")} className={WAY}>
                      <Smartphone size={15} className="shrink-0 text-subtle" aria-hidden="true" /> Authenticator app or recovery code
                    </button>
                  </li>
                )}
                {step !== "email" && options.emailCodeAvailable && (
                  <li>
                    <button type="button" onClick={() => choose("email")} className={WAY}>
                      <Mail size={15} className="shrink-0 text-subtle" aria-hidden="true" /> Email a code to {options.emailHint || "your address"}
                    </button>
                  </li>
                )}
                {step !== "pin" && pinOffered && (
                  <li>
                    <button type="button" onClick={() => choose("pin")} className={WAY}>
                      <KeyRound size={15} className="shrink-0 text-subtle" aria-hidden="true" /> Use personal PIN
                    </button>
                  </li>
                )}
                {step === "code" && (
                  <li className="px-1 text-[11px] text-subtle">
                    A recovery code goes in the same box as the authenticator code.
                    {options.pinAvailable && !pinOffered ? ` Your personal PIN shows up here after ${CODE_FAILURES_BEFORE_PIN} wrong codes.` : ""}
                  </li>
                )}
              </ul>
            )}
          </div>
          <button type="button" onClick={back} className="mt-3 text-xs text-subtle underline underline-offset-4">
            ← Back
          </button>
        </div>
      )}
      {error ? (
        <p role="alert" className={ALERT}>
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending || checking} className="w-full">
        <LogIn size={15} /> {pending || checking ? "Signing in…" : passwordStep ? "Sign in" : "Verify and sign in"}
      </Button>
    </form>
  );
}
