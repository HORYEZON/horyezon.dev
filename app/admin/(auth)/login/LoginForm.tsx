/**
 * app/admin/(auth)/login/LoginForm.tsx — email + password, then (v1.12,
 * kalamari.arts' Docs/Admin_SignInMethods_121226.md §4.1) the second layer
 * Admin → Security → Ways to sign in asks for, with "Try another way" under
 * it (SecondStep.tsx). "Sign in with Face ID / fingerprint" sits above the
 * form while one-tap is on (OneTapPasskey.tsx).
 *
 * The first step asks /api/auth/check-password what comes after the
 * password; it never makes a session. Signing in itself is next-auth's
 * signIn() from the browser (since v1.12: a Face ID / fingerprint answer has
 * to come from the device's prompt before it), and auth.ts checks the
 * password and the answer again.
 */
"use client";

import { LogIn } from "lucide-react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { collectDeviceHints } from "@/lib/login-history/hints-client";
import { OneTapPasskey } from "./OneTapPasskey";
import { SecondStepPanel, secondStepError, submitLabel, useSecondStep, type SecondStepInfo } from "./SecondStep";

const ALERT = "rounded-lg border border-down/40 bg-down/10 px-3 py-2 text-sm text-fg";

export function LoginForm({ callbackUrl, oneTap = false }: { callbackUrl: string; oneTap?: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Every request on the second step proves the password again: none of
  // those routes trusts this page's word for it.
  const proveIt = (url: string) => () =>
    fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
  const second = useSecondStep(
    { emailCode: proveIt("/api/auth/email-code"), smsCode: proveIt("/api/auth/sms-code"), passkeyOptions: proveIt("/api/auth/passkey/options") },
    setError
  );
  const onSecondStep = second.info !== null;

  // The browser's Client Hints, for the sign-in history's device line.
  const device = useRef("");
  useEffect(() => {
    void collectDeviceHints().then((hints) => {
      device.current = JSON.stringify(hints);
    });
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (!onSecondStep) {
        const res = await fetch("/api/auth/check-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return void setError(data.error || "That email and password don't match.");
        if (data.secondStep) return void second.begin(data.secondStep as SecondStepInfo);
      }

      // Face ID / fingerprint: the device's prompt first.
      if (onSecondStep && second.step === "passkey" && !(await second.preparePasskey())) return;
      // Only the fields this step uses: signIn() sends its options as a form,
      // where an `undefined` arrives as the word "undefined".
      const result = await signIn("credentials", {
        email,
        password,
        ...(onSecondStep ? second.fields() : {}),
        ...(device.current ? { device: device.current } : {}),
        redirect: false,
      });
      if (result?.error) {
        // Two-factor switched on between the check and the sign-in: ask for it now.
        if (result.code === "totp_required" && !onSecondStep) return void setError("Something changed. Sign in again.");
        setError(secondStepError(result.code, onSecondStep ? second.step : null));
        if (onSecondStep) second.failed();
        else setPassword("");
        return;
      }
      router.push(callbackUrl);
      router.refresh();
    } catch {
      setError("Couldn't reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function back() {
    second.reset();
    setError("");
  }

  return (
    <>
      {oneTap && !onSecondStep && <OneTapPasskey callbackUrl={callbackUrl} device={() => device.current} setError={setError} />}
      <form onSubmit={submit} className="space-y-4">
        {!onSecondStep ? (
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
            <SecondStepPanel s={second} />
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
        <Button type="submit" disabled={busy} className="w-full">
          <LogIn size={15} /> {busy ? "Signing in…" : onSecondStep ? submitLabel(second.step) : "Sign in"}
        </Button>
      </form>
    </>
  );
}
