/**
 * app/admin/(auth)/login/SecondStep.tsx — the second step of signing in
 * (v1.12, kalamari.arts' Docs/Admin_SignInMethods_121226.md §4): the layer
 * Admin → Security → Ways to sign in asks for, and "Try another way" under
 * it, always. The list opens by itself after three wrong answers, or one
 * failed or cancelled Face ID / fingerprint. Ported from kalamari.arts'
 * app/(auth)/login/SecondStep.tsx, in this admin's look.
 */
"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Fingerprint, KeyRound, LifeBuoy, Mail, MessageSquareText, Smartphone } from "lucide-react";
import { browserSupportsWebAuthn, startAuthentication, type PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/browser";
import { PIN_LOCK_MINUTES, PIN_MAX_DIGITS } from "@/lib/pin-rules";
import { OTHER_WAYS_OPEN_AFTER, OTHER_WAYS_OPEN_AFTER_PASSKEY, type SecondLayer, type SignInMethod } from "@/lib/sign-in-policy";

export type StepKind = "authenticator" | "recovery" | "email" | "sms" | "pin" | "passkey";
/** The steps whose code the site sends: by email, or by text. */
type SentCodeStep = "email" | "sms";

/** What /api/auth/check-password answers with (`secondStep`). */
export interface SecondStepInfo {
  layer: SecondLayer;
  others: SignInMethod[];
  recovery: boolean;
  emailHint: string;
  /** "0917 ••• 4567" when a number is confirmed. */
  phoneHint?: string | null;
}

function stepFor(method: SecondLayer): StepKind {
  return method === "email" || method === "sms" || method === "pin" || method === "passkey" ? method : "authenticator";
}

const NO_SENT: Record<SentCodeStep, string> = { email: "", sms: "" };
const NO_WAIT: Record<SentCodeStep, number> = { email: 0, sms: 0 };

/** The submit button's words for a step. */
export function submitLabel(step: StepKind): string {
  return step === "passkey" ? "Use Face ID / fingerprint" : "Verify and sign in";
}

/** Options for the device's prompt, kept for 4 minutes (the challenge lasts 5). */
const PASSKEY_OPTIONS_FRESH_MS = 4 * 60_000;

/** What a Face ID / fingerprint prompt that didn't finish says. */
export function passkeyPromptError(error: unknown): string {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "AbortError") return "Face ID / fingerprint was cancelled or didn't match. Try again, or try another way.";
  if (name === "InvalidStateError" || name === "SecurityError") return "This device has no Face ID / fingerprint for this site. Try another way.";
  return "This browser couldn't use Face ID / fingerprint. Try another way.";
}

/** What a failed sign-in says, read from Auth.js's `result.code` (auth.ts's SecondStepError). */
export function secondStepError(code: string | undefined, step: StepKind | null): string {
  const left = /_(\d+)$/.exec(code ?? "")?.[1];
  const tries = (n: string) => `${n} ${n === "1" ? "try" : "tries"} left`;
  if (code === "too_many_attempts") return "Too many attempts. Wait 15 minutes, then try again.";
  if (!step) return "That email and password don't match.";
  if (code?.startsWith("wrong_pin_") && left) return `Wrong PIN — ${tries(left)} before it locks for ${PIN_LOCK_MINUTES} minutes.`;
  if (code === "pin_locked") return `Too many wrong PINs, so it's locked for ${PIN_LOCK_MINUTES} minutes. Try another way.`;
  if (code === "pin_not_set") return "There's no personal PIN set.";
  if (code?.startsWith("wrong_email_code_") && left) return `That code isn't right — ${tries(left)}.`;
  if (code === "email_code_expired") return "That code has expired or was already used. Send a new one.";
  if (code?.startsWith("wrong_sms_code_") && left) return `That code isn't right — ${tries(left)}.`;
  if (code === "sms_code_expired") return "That code has expired or was already used. Text a new one.";
  if (code === "method_off") return "That way is switched off for this sign-in. Try another way.";
  if (code === "passkey_failed") return "Face ID / fingerprint didn't check out. Try again, or try another way.";
  if (step === "recovery") return "That recovery code isn't right, or it was already used.";
  return step === "authenticator" ? "That code isn't right." : "That didn't work. Try again.";
}

export function useSecondStep(
  requests: {
    /** Emails a code (/api/auth/email-code, with the email and password again). */
    emailCode: () => Promise<Response>;
    /** Texts a code (/api/auth/sms-code). */
    smsCode: () => Promise<Response>;
    /** The Face ID / fingerprint prompt's options (/api/auth/passkey/options). */
    passkeyOptions: () => Promise<Response>;
  },
  setError: (message: string) => void
) {
  const [info, setInfo] = useState<SecondStepInfo | null>(null);
  const [step, setStep] = useState<StepKind>("authenticator");
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  // The emailed or texted code: one box, whichever step is on screen.
  const [sentCode, setSentCode] = useState("");
  const [showOtherWays, setShowOtherWays] = useState(false);
  const [notices, setNotices] = useState(NO_SENT);
  const [sending, setSending] = useState<SentCodeStep | null>(null);
  const [waits, setWaits] = useState(NO_WAIT);
  // Face ID / fingerprint: the prompt's options are fetched when the step
  // opens, so the button can start the prompt at once (Safari wants the tap
  // and the prompt together); the device's answer waits here for fields().
  const passkeyOptions = useRef<{ json: PublicKeyCredentialRequestOptionsJSON; at: number } | null>(null);
  const passkeyAnswer = useRef("");
  const failures = useRef(0);
  const [passkeyUnsupported, setPasskeyUnsupported] = useState(false);

  useEffect(() => {
    if (waits.email <= 0 && waits.sms <= 0) return;
    const timer = setTimeout(() => setWaits((w) => ({ email: Math.max(0, w.email - 1), sms: Math.max(0, w.sms - 1) })), 1000);
    return () => clearTimeout(timer);
  }, [waits]);

  async function sendCode(via: SentCodeStep) {
    setSending(via);
    setError("");
    const wait = (sec: number) => setWaits((w) => ({ ...w, [via]: sec }));
    try {
      const res = await (via === "sms" ? requests.smsCode() : requests.emailCode());
      const data = await res.json().catch(() => ({}));
      if (typeof data.retryAfterSec === "number") wait(data.retryAfterSec);
      if (!res.ok) {
        setError(data.error || "Couldn't send a code right now.");
        return;
      }
      const verb = via === "sms" ? "texted" : "emailed";
      setNotices((n) => ({ ...n, [via]: `We ${verb} a code to ${data.sentTo}. It works for ${data.expiresInMinutes} minutes.` }));
      wait(60);
    } catch {
      setError("Couldn't send a code right now.");
    } finally {
      setSending(null);
    }
  }

  function clearAnswers() {
    setCode("");
    setPin("");
    setSentCode("");
    passkeyAnswer.current = "";
  }

  async function fetchPasskeyOptions(): Promise<PublicKeyCredentialRequestOptionsJSON | null> {
    try {
      const res = await requests.passkeyOptions();
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.options) {
        setError(data.error || "Couldn't start Face ID / fingerprint right now.");
        return null;
      }
      passkeyOptions.current = { json: data.options, at: Date.now() };
      return data.options;
    } catch {
      setError("Couldn't start Face ID / fingerprint right now.");
      return null;
    }
  }

  /** Opens the Face ID / fingerprint step: the prompt's options, ready for the tap. */
  function openPasskeyStep() {
    passkeyOptions.current = null;
    if (!browserSupportsWebAuthn()) {
      setPasskeyUnsupported(true);
      setShowOtherWays(true);
      return;
    }
    setPasskeyUnsupported(false);
    void fetchPasskeyOptions();
  }

  /**
   * Shows the device's prompt and keeps its answer for fields(). False when it
   * didn't finish: the error is shown and the other ways open (one is enough).
   */
  async function preparePasskey(): Promise<boolean> {
    let options = passkeyOptions.current;
    if (!options || Date.now() - options.at > PASSKEY_OPTIONS_FRESH_MS) {
      const json = await fetchPasskeyOptions();
      if (!json) return false;
      options = { json, at: Date.now() };
    }
    passkeyOptions.current = null; // one prompt per challenge
    try {
      const answer = await startAuthentication({ optionsJSON: options.json });
      passkeyAnswer.current = JSON.stringify(answer);
      return true;
    } catch (error) {
      setError(passkeyPromptError(error));
      failed();
      return false;
    }
  }

  /** Starts the step: the layer first. An emailed or texted code layer sends one straight away. */
  function begin(next: SecondStepInfo) {
    setInfo(next);
    clearAnswers();
    setNotices(NO_SENT);
    setShowOtherWays(false);
    failures.current = 0;
    const first = stepFor(next.layer);
    setStep(first);
    if (first === "email" || first === "sms") void sendCode(first);
    if (first === "passkey") openPasskeyStep();
  }

  function choose(next: StepKind) {
    setStep(next);
    setShowOtherWays(false);
    failures.current = 0;
    setError("");
    clearAnswers();
    if ((next === "email" || next === "sms") && !notices[next]) void sendCode(next);
    if (next === "passkey") openPasskeyStep();
  }

  /** Only the field this step uses: signIn() posts its options as a form, where undefined becomes "undefined". */
  function fields(): Record<string, string> {
    if (step === "pin") return { pin };
    if (step === "email") return { emailCode: sentCode };
    if (step === "sms") return { smsCode: sentCode };
    if (step === "passkey") return { passkey: passkeyAnswer.current };
    return { code };
  }

  /** A wrong answer: clear the box, and open the other ways after three (after one Face ID / fingerprint). */
  function failed() {
    clearAnswers();
    failures.current += 1;
    if (failures.current >= (step === "passkey" ? OTHER_WAYS_OPEN_AFTER_PASSKEY : OTHER_WAYS_OPEN_AFTER)) setShowOtherWays(true);
    // A fresh challenge for the next try.
    if (step === "passkey" && browserSupportsWebAuthn()) void fetchPasskeyOptions();
  }

  function reset() {
    setInfo(null);
    clearAnswers();
    setNotices(NO_SENT);
    setShowOtherWays(false);
    failures.current = 0;
    setStep("authenticator");
    passkeyOptions.current = null;
  }

  return {
    info,
    step,
    code,
    setCode,
    pin,
    setPin,
    sentCode,
    setSentCode,
    showOtherWays,
    setShowOtherWays,
    notices,
    sending,
    waits,
    sendCode,
    passkeyUnsupported,
    preparePasskey,
    begin,
    choose,
    fields,
    failed,
    reset,
  };
}

export type SecondStepState = ReturnType<typeof useSecondStep>;

const WAY = "flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm hover:bg-raised";
const BOX = "admin-input text-center font-mono tracking-[0.3em]";
const LABEL = "mb-1.5 block text-sm font-medium";
const LINK = "text-xs text-accent-text underline underline-offset-4 disabled:opacity-50";

/** The emailed or texted code's box, its notice and "Send a new code". */
function SentCodeBox({ s, via }: { s: SecondStepState; via: SentCodeStep }) {
  const id = via === "sms" ? "sms-code" : "email-code";
  const wait = s.waits[via];
  const notice = s.notices[via];
  return (
    <>
      <label htmlFor={id} className={LABEL}>
        {via === "sms" ? "Code from the text message" : "Code from your email"}
      </label>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        required
        maxLength={6}
        placeholder="000000"
        value={s.sentCode}
        onChange={(e) => s.setSentCode(e.target.value.replace(/\D/g, ""))}
        className={BOX}
      />
      <p className="mt-2 text-xs text-subtle" aria-live="polite">
        {s.sending === via ? (via === "sms" ? "Texting a code…" : "Sending a code…") : notice}
      </p>
      <button type="button" onClick={() => void s.sendCode(via)} disabled={s.sending !== null || wait > 0} className={LINK}>
        {wait > 0 ? `Send a new code in ${wait} s` : notice ? "Send a new code" : "Send the code"}
      </button>
    </>
  );
}

export function SecondStepPanel({ s }: { s: SecondStepState }) {
  const info = s.info;
  if (!info) return null;

  // The ways "Try another way" lists: the layer (when it isn't the step on
  // screen), the other ways switched on, and recovery codes while any are left.
  const icon = (node: ReactNode) => <span className="shrink-0 text-subtle" aria-hidden="true">{node}</span>;
  const ways: { step: StepKind; label: string; icon: ReactNode }[] = [];
  for (const m of [info.layer, ...info.others]) {
    if (m === "authenticator") ways.push({ step: "authenticator", label: "Authenticator app", icon: icon(<Smartphone size={15} />) });
    if (m === "email") ways.push({ step: "email", label: `Email a code to ${info.emailHint || "your address"}`, icon: icon(<Mail size={15} />) });
    if (m === "sms") ways.push({ step: "sms", label: `Text a code to ${info.phoneHint || "your phone"}`, icon: icon(<MessageSquareText size={15} />) });
    if (m === "pin") ways.push({ step: "pin", label: "Use your personal PIN", icon: icon(<KeyRound size={15} />) });
    if (m === "passkey") ways.push({ step: "passkey", label: "Use Face ID / fingerprint", icon: icon(<Fingerprint size={15} />) });
  }
  if (info.recovery) ways.push({ step: "recovery", label: "Use a recovery code", icon: icon(<LifeBuoy size={15} />) });
  const otherWays = ways.filter((w) => w.step !== s.step);

  return (
    <div data-second-step={s.step}>
      {s.step === "authenticator" && (
        <>
          <label htmlFor="code" className={LABEL}>
            Code from your authenticator app
          </label>
          <input
            id="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            required
            maxLength={6}
            placeholder="000000"
            value={s.code}
            onChange={(e) => s.setCode(e.target.value.replace(/\D/g, ""))}
            className={BOX}
          />
        </>
      )}

      {s.step === "recovery" && (
        <>
          <label htmlFor="recovery-code" className={LABEL}>
            Recovery code
          </label>
          <input id="recovery-code" autoComplete="off" autoFocus required placeholder="XXXX-XXXX" value={s.code} onChange={(e) => s.setCode(e.target.value)} className={BOX} />
          <p className="mt-2 text-xs text-subtle">One of the 10 codes you saved when you set up the authenticator. Each works once.</p>
        </>
      )}

      {(s.step === "email" || s.step === "sms") && <SentCodeBox s={s} via={s.step} />}

      {s.step === "pin" && (
        <>
          <label htmlFor="pin" className={LABEL}>
            Personal PIN
          </label>
          <input
            id="pin"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            required
            maxLength={PIN_MAX_DIGITS}
            placeholder="••••••"
            value={s.pin}
            onChange={(e) => s.setPin(e.target.value.replace(/\D/g, ""))}
            className={BOX}
          />
          <p className="mt-2 text-xs text-subtle">The 6 to 8 digits you set under Admin → Security.</p>
        </>
      )}

      {s.step === "passkey" && (
        <div className="flex items-start gap-3" data-passkey-step="">
          <Fingerprint size={26} className="mt-0.5 shrink-0 text-subtle" aria-hidden="true" />
          <p className="text-sm text-muted">
            {s.passkeyUnsupported
              ? "This browser can't use Face ID or fingerprint. Try another way below."
              : "Press the button below, then use this device's fingerprint or face unlock."}
          </p>
        </div>
      )}

      {/* Always there (the owner's pick, 12/12/26), and open by itself after three wrong answers. */}
      {otherWays.length > 0 && (
        <div className="mt-3">
          <button type="button" onClick={() => s.setShowOtherWays(!s.showOtherWays)} aria-expanded={s.showOtherWays} className={LINK}>
            Try another way
          </button>
          {s.showOtherWays && (
            <ul className="mt-2 space-y-1.5" data-other-ways="">
              {otherWays.map((w) => (
                <li key={w.step}>
                  <button type="button" onClick={() => s.choose(w.step)} className={WAY} data-way={w.step}>
                    {w.icon}
                    {w.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
