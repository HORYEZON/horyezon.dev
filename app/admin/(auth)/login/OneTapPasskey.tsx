/**
 * app/admin/(auth)/login/OneTapPasskey.tsx — "Sign in with Face ID /
 * fingerprint" above the email field (v1.12, kalamari.arts'
 * Docs/Admin_SignInMethods_121226.md §4.1): no password, no second layer. The
 * server only offers it (the login page's `oneTap`) while one-tap is switched
 * on and a device was added on this address; this hides it again where the
 * browser can't do it (no fingerprint or face unlock, or a Facebook /
 * Instagram in-app browser). Ported from kalamari.arts.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Fingerprint } from "lucide-react";
import {
  browserSupportsWebAuthn,
  platformAuthenticatorIsAvailable,
  startAuthentication,
  type PublicKeyCredentialRequestOptionsJSON,
} from "@simplewebauthn/browser";
import { Button } from "@/components/ui/Button";
import { isInAppBrowser } from "@/lib/in-app-browser";
import { passkeyPromptError } from "./SecondStep";

const FRESH_MS = 4 * 60_000;

async function fetchOptions(): Promise<PublicKeyCredentialRequestOptionsJSON | null> {
  const res = await fetch("/api/auth/passkey/options", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode: "one-tap" }),
  }).catch(() => null);
  if (!res?.ok) return null;
  const data = await res.json().catch(() => ({}));
  return data.options ?? null;
}

export function OneTapPasskey({
  callbackUrl,
  device,
  setError,
}: {
  callbackUrl: string;
  /** The login form's Client Hints, for the sign-in history. */
  device: () => string;
  setError: (message: string) => void;
}) {
  const router = useRouter();
  const [usable, setUsable] = useState(false);
  const [busy, setBusy] = useState(false);
  // Fetched ahead, so the tap starts the prompt at once (Safari wants them together).
  const options = useRef<{ json: PublicKeyCredentialRequestOptionsJSON; at: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!browserSupportsWebAuthn() || isInAppBrowser()) return;
    void platformAuthenticatorIsAvailable().then(async (available) => {
      if (!available || cancelled) return;
      const json = await fetchOptions();
      if (cancelled || !json) return;
      options.current = { json, at: Date.now() };
      setUsable(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function go() {
    setBusy(true);
    setError("");
    try {
      let ready = options.current;
      options.current = null;
      if (!ready || Date.now() - ready.at > FRESH_MS) {
        const json = await fetchOptions();
        if (!json) {
          setError("Couldn't start Face ID / fingerprint right now. Sign in with your password.");
          return;
        }
        ready = { json, at: Date.now() };
      }
      let answer;
      try {
        answer = await startAuthentication({ optionsJSON: ready.json });
      } catch (error) {
        setError(passkeyPromptError(error).replace("try another way", "sign in with your password"));
        return;
      }
      const hints = device();
      const result = await signIn("passkey", { response: JSON.stringify(answer), ...(hints ? { device: hints } : {}), redirect: false });
      if (result?.error) {
        setError(
          result.code === "method_off"
            ? "Face ID / fingerprint sign-in is switched off. Sign in with your password."
            : result.code === "too_many_attempts"
              ? "Too many attempts. Wait 15 minutes, then try again."
              : "Face ID / fingerprint didn't check out. Try again, or sign in with your password."
        );
        return;
      }
      router.push(callbackUrl);
      router.refresh();
    } finally {
      setBusy(false);
      // A fresh challenge for another try.
      if (!options.current) {
        void fetchOptions().then((json) => {
          if (json) options.current = { json, at: Date.now() };
        });
      }
    }
  }

  if (!usable) return null;
  return (
    <div className="mb-5" data-one-tap="">
      <Button type="button" variant="secondary" onClick={() => void go()} disabled={busy} className="w-full">
        <Fingerprint size={16} aria-hidden="true" /> {busy ? "Waiting for Face ID / fingerprint…" : "Sign in with Face ID / fingerprint"}
      </Button>
      <div className="mt-5 flex items-center gap-3" aria-hidden="true">
        <div className="h-px flex-1 bg-line" />
        <span className="text-[11px] uppercase tracking-widest text-subtle">or with your password</span>
        <div className="h-px flex-1 bg-line" />
      </div>
    </div>
  );
}
