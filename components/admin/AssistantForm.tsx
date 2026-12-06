/**
 * components/admin/AssistantForm.tsx — Admin → Ask Rye's settings.
 *
 * Edits the "assistant" section of the site settings (lib/content/site.ts)
 * and saves only that section (PATCH /api/admin/settings), so it never
 * overwrites what Admin → Settings saved. Fields reuse FieldInput, like every
 * other admin form.
 *
 * "Test this model" asks the provider for a one-word reply with the model in
 * the box, saved or not (POST /api/admin/assistant/test).
 */
"use client";

import { ArrowDown, ArrowUp, Loader2, Plus, Save, X, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { AdminApiError, adminApi } from "@/lib/admin/client";
import type { Field } from "@/lib/admin/resources";
import type { AssistantSettings } from "@/lib/content/site";
import { cn } from "@/lib/utils";
import { FieldInput } from "./FieldInput";
import { toast } from "./toast";

/** Number inputs hold text while being typed; they become numbers on save. */
type Values = Omit<AssistantSettings, "dailyCap" | "retentionDays"> & { dailyCap: string; retentionDays: string };
type TestResult = { model: string; ok: boolean; ms: number; provider?: string; reply?: string; error?: string };

// Same limits as the schema (lib/content/site.ts).
const MAX_SAVED = 12;
const MAX_QUESTION = 160;
const MAX_ANSWER = 1500;

const FIELDS = {
  mode: {
    name: "mode",
    label: "Mode",
    type: "select",
    required: true,
    half: true,
    options: [
      { value: "ai", label: "AI answers typed questions" },
      { value: "faq", label: "Saved answers only" },
      { value: "off", label: "Off (no button)" },
    ],
    help: "In AI mode it falls back to the saved answers by itself when there's no key, the day's cap is spent, or the provider is down.",
  },
  name: { name: "name", label: "Name", type: "text", required: true, half: true, help: "On the button and the panel's title." },
  greeting: { name: "greeting", label: "Greeting", type: "textarea", required: true, help: "The first thing it says, before any question." },
  notes: {
    name: "notes",
    label: "Notes for the AI",
    type: "textarea",
    help: "Facts it should know beyond the site's pages, or how to answer, e.g. “Booked until March 2027.” The fixed rules stay on top: no prices, no personal details, only questions about your work.",
  },
  model: { name: "model", label: "Model", type: "text", required: true, half: true, help: "The provider's model id, e.g. openai/gpt-oss-20b or llama-3.3-70b-versatile on Groq." },
  dailyCap: { name: "dailyCap", label: "Typed answers a day", type: "number", required: true, half: true, help: "For all visitors together (Manila days). 0 = saved answers only." },
  saveTranscripts: { name: "saveTranscripts", label: "Keep conversations", type: "boolean" },
  retentionDays: { name: "retentionDays", label: "Keep them for (days)", type: "number", required: true, half: true, help: "Older conversations are deleted as new ones come in. 1–365." },
} satisfies Record<string, Field>;

type FieldName = keyof typeof FIELDS;

const toValues = (settings: AssistantSettings): Values => ({
  ...settings,
  dailyCap: String(settings.dailyCap),
  retentionDays: String(settings.retentionDays),
});

type AssistantFormProps = { initial: AssistantSettings; readOnly: boolean; connected: boolean };

export function AssistantForm({ initial, readOnly, connected }: AssistantFormProps) {
  const router = useRouter();
  const [values, setValues] = useState<Values>(() => toValues(initial));
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [testing, setTesting] = useState(false);
  const [test, setTest] = useState<TestResult | null>(null);

  // Leaving with unsaved changes asks first (same as Admin → Settings).
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function update<K extends keyof Values>(key: K, value: Values[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setDirty(true);
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  }

  const saved = values.savedAnswers;
  const setSaved = (next: Values["savedAnswers"]) => update("savedAnswers", next);
  const move = (from: number, to: number) => setSaved(saved.map((item, i, all) => (i === from ? all[to] : i === to ? all[from] : item)));

  async function save(event: React.FormEvent) {
    event.preventDefault();
    // The two number boxes: whole numbers only (the server checks the ranges).
    const local: Record<string, string> = {};
    for (const key of ["dailyCap", "retentionDays"] as const) {
      if (!/^\d+$/.test(values[key].trim())) local[key] = "A whole number.";
    }
    if (Object.keys(local).length) {
      setErrors(local);
      toast.error("Some settings need another look.");
      return;
    }

    setSaving(true);
    setErrors({});
    try {
      const assistant: AssistantSettings = { ...values, dailyCap: Number(values.dailyCap), retentionDays: Number(values.retentionDays) };
      await adminApi("/api/admin/settings", { method: "PATCH", body: { assistant } });
      toast.success("Saved. Ask Rye uses it from the next question.");
      setDirty(false);
      router.refresh();
    } catch (error) {
      if (error instanceof AdminApiError) {
        // "assistant.savedAnswers.0.answer" → "savedAnswers.0.answer"
        setErrors(Object.fromEntries(Object.entries(error.fieldErrors).map(([key, list]) => [key.replace(/^assistant\./, ""), list?.[0]])));
        toast.error(error.message);
      } else {
        toast.error("Couldn't save Ask Rye's settings.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function runTest() {
    setTesting(true);
    setTest(null);
    try {
      setTest(await adminApi<TestResult>("/api/admin/assistant/test", { method: "POST", body: { model: values.model.trim() } }));
    } catch (error) {
      setTest({ model: values.model, ok: false, ms: 0, error: error instanceof Error ? error.message : "The test didn't run." });
    } finally {
      setTesting(false);
    }
  }

  /** One labelled field, laid out like Admin → Settings. */
  const row = (name: FieldName, extra?: React.ReactNode) => {
    const field: Field = FIELDS[name];
    const isSwitch = field.type === "boolean";
    const error = errors[name];
    return (
      <div key={name} className={cn(!field.half && !isSwitch && "md:col-span-2", isSwitch && "flex items-center justify-between gap-4 rounded-lg border px-4 py-3")}>
        <label htmlFor={`field-${field.name}`} className={cn("block text-sm font-medium", !isSwitch && "mb-1.5")}>
          {field.label}
          {field.required ? <span className="text-down"> *</span> : null}
        </label>
        <FieldInput field={field} value={values[name]} onChange={(value) => update(name, value as Values[FieldName])} disabled={readOnly} uploadsEnabled={false} />
        {!isSwitch && (field.help || error) ? <p className={cn("mt-1.5 text-xs", error ? "text-down" : "text-subtle")}>{error ?? field.help}</p> : null}
        {extra}
      </div>
    );
  };

  return (
    <form onSubmit={save} className="space-y-6 pb-28" noValidate>
      <fieldset className="rounded-2xl border bg-panel/40 p-5 sm:p-6">
        <legend className="sr-only">How it behaves</legend>
        <h2 className="kicker">How it behaves</h2>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          {row("mode")}
          {row("name")}
          {row("greeting")}
          {row("notes")}
        </div>
      </fieldset>

      <fieldset className="rounded-2xl border bg-panel/40 p-5 sm:p-6">
        <legend className="sr-only">Model and limits</legend>
        <h2 className="kicker">Model &amp; limits</h2>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          {row(
            "model",
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" disabled={!connected || testing || !values.model.trim()} onClick={runTest}>
                {testing ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Zap size={14} aria-hidden="true" />}
                {testing ? "Asking…" : "Test this model"}
              </Button>
              <span className="text-xs" aria-live="polite">
                {!connected ? (
                  <span className="text-subtle">Needs an AI key first (see Connection above).</span>
                ) : test ? (
                  test.ok ? (
                    <span className="text-ok">
                      {test.provider ?? "The provider"} answered in {test.ms} ms{test.reply ? `: “${test.reply}”` : ""}
                    </span>
                  ) : (
                    <span className="break-words text-down">{test.error ?? "It didn't answer."}</span>
                  )
                ) : null}
              </span>
            </div>
          )}
          {row("dailyCap")}
          {row("saveTranscripts")}
          {row("retentionDays")}
        </div>
      </fieldset>

      <fieldset className="rounded-2xl border bg-panel/40 p-5 sm:p-6">
        <legend className="sr-only">Saved answers</legend>
        <h2 className="kicker">Saved answers</h2>
        <p className="mt-1 text-xs text-subtle">
          Shown as questions to tap. They answer instantly, cost nothing, and are all the assistant says when the AI is off or resting. Markdown;
          links to your own pages (/work, /contact) work.
        </p>
        <ol className="mt-5 space-y-4">
          {saved.map((item, index) => {
            const questionError = errors[`savedAnswers.${index}.question`];
            const answerError = errors[`savedAnswers.${index}.answer`];
            const answerField: Field = { name: `saved-${index}-answer`, label: "Answer", type: "markdown" };
            return (
              <li key={index} className="rounded-xl border p-4">
                <div className="flex items-start gap-2">
                  <span className="mt-2.5 font-mono text-xs text-subtle">{String(index + 1).padStart(2, "0")}</span>
                  <div className="min-w-0 flex-1 space-y-3">
                    <div>
                      <label htmlFor={`saved-${index}-question`} className="sr-only">
                        Question {index + 1}
                      </label>
                      <input
                        id={`saved-${index}-question`}
                        value={item.question}
                        maxLength={MAX_QUESTION}
                        disabled={readOnly}
                        placeholder="What does Ryan do?"
                        onChange={(e) => setSaved(saved.map((s, i) => (i === index ? { ...s, question: e.target.value } : s)))}
                        className="admin-input font-medium"
                      />
                      {questionError ? <p className="mt-1.5 text-xs text-down">{questionError}</p> : null}
                    </div>
                    <div>
                      <label htmlFor={`field-${answerField.name}`} className="sr-only">
                        Answer {index + 1}
                      </label>
                      <FieldInput
                        field={answerField}
                        value={item.answer}
                        disabled={readOnly}
                        uploadsEnabled={false}
                        onChange={(value) => setSaved(saved.map((s, i) => (i === index ? { ...s, answer: String(value).slice(0, MAX_ANSWER) } : s)))}
                      />
                      <p className={cn("mt-1.5 text-xs", answerError ? "text-down" : "text-subtle")}>
                        {answerError ?? `${item.answer.length} / ${MAX_ANSWER}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <Button size="sm" variant="ghost" disabled={readOnly || index === 0} onClick={() => move(index, index - 1)} aria-label={`Move answer ${index + 1} up`}>
                      <ArrowUp size={14} aria-hidden="true" />
                    </Button>
                    <Button size="sm" variant="ghost" disabled={readOnly || index === saved.length - 1} onClick={() => move(index, index + 1)} aria-label={`Move answer ${index + 1} down`}>
                      <ArrowDown size={14} aria-hidden="true" />
                    </Button>
                    <Button size="sm" variant="ghost" disabled={readOnly} onClick={() => setSaved(saved.filter((_, i) => i !== index))} aria-label={`Remove answer ${index + 1}`}>
                      <X size={14} aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
        <Button size="sm" variant="secondary" className="mt-4" disabled={readOnly || saved.length >= MAX_SAVED} onClick={() => setSaved([...saved, { question: "", answer: "" }])}>
          <Plus size={14} aria-hidden="true" /> {saved.length >= MAX_SAVED ? `${MAX_SAVED} is the most` : "Add a saved answer"}
        </Button>
      </fieldset>

      <div data-save-bar className="fixed inset-x-0 bottom-0 z-30 border-t bg-bg/90 backdrop-blur lg:left-60">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3 sm:px-8">
          <span className="font-mono text-xs text-subtle" aria-live="polite">
            {readOnly ? "Read-only until the database is connected" : dirty ? "● Unsaved changes" : "All changes saved"}
          </span>
          <Button type="submit" disabled={readOnly || saving} className="ml-auto">
            <Save size={15} aria-hidden="true" /> {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>
    </form>
  );
}
