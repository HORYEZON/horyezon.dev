/**
 * components/admin/EntranceForm.tsx — Admin → Entrance.
 *
 * Edits the "entrance" section of the site settings (lib/content/site.ts):
 * off, the Splash, or the 3D foyer; how often; the transition; the words.
 * Saved with PATCH /api/admin/settings { entrance }. "Preview" opens the
 * home page with ?entrance, which shows the saved Entrance even to someone
 * who has already seen it.
 */
"use client";

import { DoorOpen, ExternalLink, Save, Sparkles, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, buttonClass } from "@/components/ui/Button";
import { AdminApiError, adminApi } from "@/lib/admin/client";
import type { Field } from "@/lib/admin/resources";
import type { EntranceSettings } from "@/lib/content/site";
import { ENTRANCE_EFFECTS } from "@/lib/entrance";
import { cn } from "@/lib/utils";
import { AdminSelect } from "./AdminSelect";
import { FieldInput } from "./FieldInput";
import { toast } from "./toast";

const MODES: Array<{ value: EntranceSettings["mode"]; title: string; text: string; icon: typeof X }> = [
  { value: "off", title: "Off", text: "Visitors land straight on the home page.", icon: X },
  { value: "splash", title: "Entrance Splash", text: "The turning logo, your title and an Enter button, then the transition into the site.", icon: Sparkles },
  { value: "foyer", title: "Museum Room Spawn", text: "A small 3D foyer with one door. Walking through it (or Skip) plays the transition into the site. Without 3D support, the Splash shows instead.", icon: DoorOpen },
];

const TEXT_FIELDS: Field[] = [
  { name: "title", label: "Title", type: "text", required: true, help: "Small capitals above the subtitle." },
  { name: "subtitle", label: "Subtitle", type: "text", help: "One line, optional." },
  { name: "button", label: "Button", type: "text", required: true, half: true },
  { name: "doorLabel", label: "Foyer door sign", type: "text", required: true, half: true, help: "On the foyer's one door." },
];

export function EntranceForm({ initial, readOnly }: { initial: EntranceSettings; readOnly: boolean }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(values) !== JSON.stringify(saved);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const update = <K extends keyof EntranceSettings>(key: K, value: EntranceSettings[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  };

  async function save() {
    setSaving(true);
    try {
      await adminApi("/api/admin/settings", { method: "PATCH", body: { entrance: values } });
      setSaved(values);
      toast.success(values.mode === "off" ? "Saved. The Entrance is off." : "Saved. Preview it to see what visitors meet.");
      router.refresh();
    } catch (error) {
      if (error instanceof AdminApiError) {
        setErrors(Object.fromEntries(Object.entries(error.fieldErrors).map(([key, list]) => [key.replace(/^entrance\./, ""), list?.[0]])));
        toast.error(error.message);
      } else toast.error("Couldn't save the Entrance.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 pb-28">
      <fieldset className="rounded-2xl border bg-panel/40 p-5">
        <legend className="sr-only">What visitors meet first</legend>
        <h2 className="kicker">What visitors meet first</h2>
        <div role="radiogroup" aria-label="Entrance" className="mt-4 grid gap-3 md:grid-cols-3">
          {MODES.map(({ value, title, text, icon: Icon }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={values.mode === value}
              disabled={readOnly}
              onClick={() => update("mode", value)}
              className={cn(
                "rounded-xl border p-4 text-left transition-colors",
                values.mode === value ? "border-accent/70 bg-raised ring-2 ring-accent/20" : "hover:border-line-strong"
              )}
            >
              <Icon size={18} className={values.mode === value ? "text-accent-text" : "text-subtle"} aria-hidden="true" />
              <span className="mt-3 block text-sm font-semibold">{title}</span>
              <span className="mt-1 block text-xs leading-relaxed text-muted">{text}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className={cn("rounded-2xl border bg-panel/40 p-5", values.mode === "off" && "opacity-60")}>
        <legend className="sr-only">How it works</legend>
        <h2 className="kicker">How it works</h2>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <div>
            <label htmlFor="entrance-frequency" className="mb-1.5 block text-sm font-medium">
              How often
            </label>
            <AdminSelect id="entrance-frequency" value={values.frequency} disabled={readOnly} onChange={(e) => update("frequency", e.target.value as EntranceSettings["frequency"])}>
              <option value="session">Once per visit (until the browser is closed)</option>
              <option value="visit">Every time someone opens the home page</option>
              <option value="device">Once on each device</option>
            </AdminSelect>
          </div>
          <div>
            <label htmlFor="entrance-effect" className="mb-1.5 block text-sm font-medium">
              Transition into the site
            </label>
            <AdminSelect id="entrance-effect" value={values.effect} disabled={readOnly} onChange={(e) => update("effect", e.target.value as EntranceSettings["effect"])}>
              {Object.entries(ENTRANCE_EFFECTS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </AdminSelect>
          </div>
          <div>
            <label htmlFor="entrance-auto" className="mb-1.5 flex justify-between text-sm font-medium">
              <span>Splash moves on by itself</span>
              <span className="font-mono text-xs text-subtle">{values.autoSeconds ? `after ${values.autoSeconds}s` : "no, it waits for the button"}</span>
            </label>
            <input id="entrance-auto" type="range" min={0} max={15} step={1} value={values.autoSeconds} disabled={readOnly} onChange={(e) => update("autoSeconds", Number(e.target.value))} className="w-full accent-[rgb(var(--accent))]" />
          </div>
        </div>
        <p className="mt-4 text-xs text-subtle">
          It shows on the home page only, never to search engines, and always has a Skip button (and Esc on the Splash). Visitors who ask their device for
          reduced motion go straight in.
        </p>
      </fieldset>

      <fieldset className={cn("rounded-2xl border bg-panel/40 p-5", values.mode === "off" && "opacity-60")}>
        <legend className="sr-only">Words</legend>
        <h2 className="kicker">Words</h2>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          {TEXT_FIELDS.map((field) => (
            <div key={field.name} className={cn(!field.half && "md:col-span-2")}>
              <label htmlFor={`field-${field.name}`} className="mb-1.5 block text-sm font-medium">
                {field.label}
                {field.required ? <span className="text-down"> *</span> : null}
              </label>
              <FieldInput field={field} value={values[field.name as keyof EntranceSettings]} disabled={readOnly} uploadsEnabled={false} onChange={(value) => update(field.name as "title", String(value))} />
              {field.help || errors[field.name] ? <p className={cn("mt-1.5 text-xs", errors[field.name] ? "text-down" : "text-subtle")}>{errors[field.name] ?? field.help}</p> : null}
            </div>
          ))}
        </div>
      </fieldset>

      <div data-save-bar className="fixed inset-x-0 bottom-0 z-30 border-t bg-bg/90 backdrop-blur lg:left-60">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3 sm:px-8">
          <span className="font-mono text-xs text-subtle" aria-live="polite">
            {readOnly ? "Read-only until the database is connected" : dirty ? "● Unsaved changes" : "All changes saved"}
          </span>
          {saved.mode !== "off" ? (
            <a href="/?entrance" target="_blank" rel="noopener" className={buttonClass("ghost", "md", "ml-auto")} title={dirty ? "Shows the saved Entrance: save first to see your changes" : undefined}>
              <ExternalLink size={15} aria-hidden="true" /> Preview
            </a>
          ) : null}
          <Button className={saved.mode === "off" ? "ml-auto" : undefined} disabled={readOnly || saving || !dirty} onClick={save}>
            <Save size={15} aria-hidden="true" /> {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>
    </div>
  );
}
