/**
 * components/contact/ContactForm.tsx — the contact form.
 *
 * Validates with the same schema as the API (lib/contact.ts) before sending,
 * then POSTs to /api/contact. Spam protection is invisible to people: a
 * hidden honeypot field and the time the form was shown (see lib/contact.ts).
 *
 * Selects follow the house "select chevron" pattern (appearance-none plus our
 * own chevron), so the browser's arrow never crowds the value.
 */
"use client";

import { ChevronDown, CircleCheck, Send } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { BUDGET_OPTIONS, TOPIC_OPTIONS, contactSchema } from "@/lib/contact";
import { cn } from "@/lib/utils";

type FieldErrors = Partial<Record<"name" | "email" | "company" | "topic" | "budget" | "message", string>>;
type Status = { kind: "idle" } | { kind: "sending" } | { kind: "sent" } | { kind: "error"; message: string };

// 16px on phones: iOS Safari zooms into any field with smaller text when it's tapped.
const inputClass =
  "w-full rounded-lg border bg-panel px-3.5 py-2.5 text-base text-fg outline-none transition-colors placeholder:text-subtle focus:border-accent/70 focus:ring-2 focus:ring-accent/20 sm:text-sm";

function Field({
  id,
  label,
  error,
  optional = false,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 flex items-baseline justify-between text-sm font-medium text-fg">
        {label}
        {optional ? <span className="font-mono text-[11px] font-normal text-subtle">optional</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-down">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function ContactForm({ enabled }: { enabled: boolean }) {
  // When the form appeared; a real person takes a few seconds to fill it in.
  const [startedAt] = useState(() => Date.now());
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const payload = {
      name: String(data.get("name") ?? ""),
      email: String(data.get("email") ?? ""),
      company: String(data.get("company") ?? ""),
      topic: data.get("topic") ? String(data.get("topic")) : undefined,
      budget: data.get("budget") ? String(data.get("budget")) : undefined,
      message: String(data.get("message") ?? ""),
      website: String(data.get("website") ?? ""),
      startedAt,
    };

    const parsed = contactSchema.safeParse(payload);
    if (!parsed.success) {
      const fieldErrors = parsed.error.flatten().fieldErrors;
      setErrors(Object.fromEntries(Object.entries(fieldErrors).map(([key, value]) => [key, value?.[0]])) as FieldErrors);
      return;
    }
    setErrors({});
    setStatus({ kind: "sending" });

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.ok) {
        setStatus({ kind: "sent" });
        return;
      }
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setStatus({ kind: "error", message: body.error ?? "That didn't go through. Please try again." });
    } catch {
      setStatus({ kind: "error", message: "You seem to be offline. Please try again." });
    }
  }

  if (status.kind === "sent") {
    return (
      <div role="status" className="rounded-2xl border bg-panel/60 p-8">
        <CircleCheck className="text-ok" size={28} aria-hidden="true" />
        <h2 className="mt-4 text-xl font-semibold">Message sent. Thank you!</h2>
        <p className="mt-2 text-muted">It went straight to my inbox. I&apos;ll reply to the email you gave.</p>
      </div>
    );
  }

  const describedBy = (field: keyof FieldErrors) => (errors[field] ? `${field}-error` : undefined);

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5" aria-label="Contact form">
      {!enabled ? (
        <p className="rounded-lg border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-fg">
          The form isn&apos;t connected yet. Please reach me through the links beside it for now.
        </p>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="name" label="Name" error={errors.name}>
          <input id="name" name="name" autoComplete="name" required className={inputClass} aria-invalid={!!errors.name} aria-describedby={describedBy("name")} />
        </Field>
        <Field id="email" label="Email" error={errors.email}>
          <input id="email" name="email" type="email" autoComplete="email" required className={inputClass} aria-invalid={!!errors.email} aria-describedby={describedBy("email")} />
        </Field>
      </div>

      <Field id="company" label="Company" optional error={errors.company}>
        <input id="company" name="company" autoComplete="organization" className={inputClass} />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="topic" label="What's it about?" optional>
          <div className="relative">
            <select id="topic" name="topic" defaultValue="" className={cn(inputClass, "cursor-pointer appearance-none pr-10")}>
              <option value="">Choose one</option>
              {TOPIC_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <ChevronDown size={15} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-subtle" aria-hidden="true" />
          </div>
        </Field>
        <Field id="budget" label="Budget" optional>
          <div className="relative">
            <select id="budget" name="budget" defaultValue="" className={cn(inputClass, "cursor-pointer appearance-none pr-10")}>
              <option value="">Choose one</option>
              {BUDGET_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <ChevronDown size={15} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-subtle" aria-hidden="true" />
          </div>
        </Field>
      </div>

      <Field id="message" label="Message" error={errors.message}>
        <textarea
          id="message"
          name="message"
          rows={6}
          required
          placeholder="What are you building, and where could I help?"
          className={cn(inputClass, "resize-y leading-relaxed")}
          aria-invalid={!!errors.message}
          aria-describedby={describedBy("message")}
        />
      </Field>

      {/* Honeypot: hidden from people and screen readers, irresistible to bots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      {status.kind === "error" ? (
        <p role="alert" className="text-sm text-down">
          {status.message}
        </p>
      ) : null}

      <Button type="submit" disabled={!enabled || status.kind === "sending"} className="w-full sm:w-auto">
        <Send size={15} aria-hidden="true" />
        {status.kind === "sending" ? "Sending…" : "Send message"}
      </Button>
    </form>
  );
}
