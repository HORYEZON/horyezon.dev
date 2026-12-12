/**
 * components/admin/HeroForm.tsx — Admin → Hero.
 *
 * The home page's first screen: the name, the title and the pitch under it
 * (also at the top of About), and how the name moves (components/home/
 * AnimatedName.tsx). A preview plays the animation with what's on the form,
 * before anything is saved.
 *
 * Saved with PATCH /api/admin/settings { person: { name, title, pitch },
 * hero }: the server merges `person` field by field, so the rest of it
 * (Settings → You) stays as stored.
 */
"use client";

import { ExternalLink, RotateCcw, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatedName } from "@/components/home/AnimatedName";
import { Button, buttonClass } from "@/components/ui/Button";
import { AdminApiError, adminApi } from "@/lib/admin/client";
import type { Field } from "@/lib/admin/resources";
import type { HeroSettings } from "@/lib/content/site";
import { HERO_CURSOR_EFFECTS, HERO_CURSORS, HERO_EFFECTS, HERO_EFFECT_META, type HeroCursor } from "@/lib/hero";
import { cn } from "@/lib/utils";
import { AdminSelect } from "./AdminSelect";
import { FieldInput } from "./FieldInput";
import { toast } from "./toast";

export type HeroText = { name: string; title: string; pitch: string };

const TEXT_FIELDS: Array<Field & { name: keyof HeroText }> = [
  { name: "name", label: "Full name", type: "text", required: true, max: 80, help: "The headline. Also your name on About, in search results and on share cards." },
  { name: "title", label: "Title", type: "text", required: true, max: 120, help: "The line under your name, on the home page and About." },
  { name: "pitch", label: "Pitch", type: "textarea", required: true, max: 400, help: "One or two sentences under the title, on the home page and About." },
];

const CURSOR_LABEL: Record<HeroCursor, string> = { bar: "Bar  |", block: "Block  █", underscore: "Underscore  _", none: "None" };

export function HeroForm({ initialText, initialHero, readOnly }: { initialText: HeroText; initialHero: HeroSettings; readOnly: boolean }) {
  const router = useRouter();
  const [text, setText] = useState(initialText);
  const [hero, setHero] = useState(initialHero);
  const [saved, setSaved] = useState({ text: initialText, hero: initialHero });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);
  const [replay, setReplay] = useState(0);
  const dirty = JSON.stringify({ text, hero }) !== JSON.stringify(saved);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const setField = (key: keyof HeroText, value: string) => {
    setText((current) => ({ ...current, [key]: value }));
    if (errors[`person.${key}`]) setErrors((current) => ({ ...current, [`person.${key}`]: undefined }));
  };
  const set = <K extends keyof HeroSettings>(key: K, value: HeroSettings[K]) => setHero((current) => ({ ...current, [key]: value }));

  async function save() {
    setSaving(true);
    try {
      await adminApi("/api/admin/settings", { method: "PATCH", body: { person: text, hero } });
      setSaved({ text, hero });
      toast.success("Saved. The home page shows it now.");
      router.refresh();
    } catch (error) {
      if (error instanceof AdminApiError) {
        setErrors(Object.fromEntries(Object.entries(error.fieldErrors).map(([key, list]) => [key, list?.[0]])));
        toast.error(error.message);
      } else toast.error("Couldn't save the hero.");
    } finally {
      setSaving(false);
    }
  }

  const moves = hero.effect !== "none";
  const goesAway = moves && hero.effect !== "wave" && hero.effect !== "glitch";

  return (
    <div className="space-y-6 pb-28">
      {/* The preview: the hero's own type sizes, with what's on the form now. */}
      <section aria-labelledby="hero-preview" className="overflow-hidden rounded-2xl border bg-bg">
        <div className="flex items-center justify-between border-b px-5 py-3">
          <h2 id="hero-preview" className="kicker">
            Preview
          </h2>
          <button type="button" onClick={() => setReplay((n) => n + 1)} className={buttonClass("ghost", "sm")}>
            <RotateCcw size={14} aria-hidden="true" /> Replay
          </button>
        </div>
        <div className="px-6 py-10 sm:px-10">
          <p className="text-5xl font-semibold tracking-display sm:text-6xl" data-testid="hero-preview-name">
            <AnimatedName key={replay} text={text.name || "Your name"} hero={hero} replay={replay} />
          </p>
          <p className="mt-4 text-xl font-medium text-fg/90 sm:text-2xl">{text.title || "Your title"}</p>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-muted">{text.pitch || "Your pitch."}</p>
        </div>
      </section>

      <fieldset className="rounded-2xl border bg-panel/40 p-5">
        <legend className="sr-only">Words</legend>
        <h2 className="kicker">Words</h2>
        <div className="mt-4 grid gap-5">
          {TEXT_FIELDS.map((field) => (
            <div key={field.name}>
              <label htmlFor={`field-${field.name}`} className="mb-1.5 block text-sm font-medium">
                {field.label}
                <span className="text-down"> *</span>
              </label>
              <FieldInput field={field} value={text[field.name]} disabled={readOnly} uploadsEnabled={false} onChange={(value) => setField(field.name, String(value))} describedBy={`field-${field.name}-help`} />
              <p id={`field-${field.name}-help`} className={cn("mt-1.5 text-xs", errors[`person.${field.name}`] ? "text-down" : "text-subtle")}>
                {errors[`person.${field.name}`] ?? field.help}
              </p>
            </div>
          ))}
        </div>
      </fieldset>

      <fieldset className="rounded-2xl border bg-panel/40 p-5">
        <legend className="sr-only">How the name moves</legend>
        <h2 className="kicker">How the name moves</h2>
        <div role="radiogroup" aria-label="Name animation" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {HERO_EFFECTS.map((effect) => (
            <button
              key={effect}
              type="button"
              role="radio"
              aria-checked={hero.effect === effect}
              disabled={readOnly}
              onClick={() => {
                set("effect", effect);
                setReplay((n) => n + 1);
              }}
              className={cn(
                "rounded-xl border p-4 text-left transition-colors",
                hero.effect === effect ? "border-accent/70 bg-raised ring-2 ring-accent/20" : "hover:border-line-strong"
              )}
            >
              <span className="block text-sm font-semibold">{HERO_EFFECT_META[effect].label}</span>
              <span className="mt-1 block text-xs leading-relaxed text-muted">{HERO_EFFECT_META[effect].description}</span>
            </button>
          ))}
        </div>

        <div className={cn("mt-6 grid gap-5 md:grid-cols-2", !moves && "opacity-60")}>
          <div>
            <label htmlFor="hero-speed" className="mb-1.5 flex justify-between text-sm font-medium">
              <span>Speed</span>
              <span className="font-mono text-xs text-subtle">{hero.letterMs} ms a letter</span>
            </label>
            <input id="hero-speed" type="range" min={30} max={400} step={10} value={hero.letterMs} disabled={readOnly || !moves} onChange={(e) => set("letterMs", Number(e.target.value))} className="w-full accent-[rgb(var(--accent))]" />
            <p className="mt-1 text-xs text-subtle">Lower is faster. Deleting runs at twice the speed.</p>
          </div>
          <div>
            <label htmlFor="hero-hold" className="mb-1.5 flex justify-between text-sm font-medium">
              <span>{hero.effect === "glitch" ? "Glitch every" : "Name stays for"}</span>
              <span className="font-mono text-xs text-subtle">{hero.holdSeconds}s</span>
            </label>
            <input id="hero-hold" type="range" min={1} max={30} step={0.5} value={hero.holdSeconds} disabled={readOnly || !moves || hero.effect === "wave"} onChange={(e) => set("holdSeconds", Number(e.target.value))} className="w-full accent-[rgb(var(--accent))]" />
          </div>
          <div className={cn(!goesAway && "opacity-60")}>
            <label htmlFor="hero-gap" className="mb-1.5 flex justify-between text-sm font-medium">
              <span>Gone for</span>
              <span className="font-mono text-xs text-subtle">{hero.gapSeconds}s</span>
            </label>
            <input id="hero-gap" type="range" min={0.2} max={10} step={0.1} value={hero.gapSeconds} disabled={readOnly || !goesAway} onChange={(e) => set("gapSeconds", Number(e.target.value))} className="w-full accent-[rgb(var(--accent))]" />
            <p className="mt-1 text-xs text-subtle">How long the name is away before it comes back.</p>
          </div>
          <div className={cn(!HERO_CURSOR_EFFECTS.has(hero.effect) && "opacity-60")}>
            <label htmlFor="hero-cursor" className="mb-1.5 block text-sm font-medium">
              Cursor
            </label>
            <AdminSelect id="hero-cursor" value={hero.cursor} disabled={readOnly || !HERO_CURSOR_EFFECTS.has(hero.effect)} onChange={(e) => set("cursor", e.target.value as HeroCursor)}>
              {HERO_CURSORS.map((cursor) => (
                <option key={cursor} value={cursor}>
                  {CURSOR_LABEL[cursor]}
                </option>
              ))}
            </AdminSelect>
            <p className="mt-1 text-xs text-subtle">Typewriter and Retype only.</p>
          </div>
        </div>

        <div className="mt-6 grid gap-3 md:grid-cols-2">
          <label className="flex items-center justify-between gap-4 rounded-lg border px-4 py-3 text-sm font-medium">
            <span>
              Over and over
              <span className="mt-0.5 block text-xs font-normal text-subtle">Off: it plays once after the page opens, then stays.</span>
            </span>
            <input type="checkbox" checked={hero.loop} disabled={readOnly || !moves} onChange={(e) => set("loop", e.target.checked)} className="size-4 accent-[rgb(var(--accent))]" />
          </label>
          <label className="flex items-center justify-between gap-4 rounded-lg border px-4 py-3 text-sm font-medium">
            <span>
              On the About page too
              <span className="mt-0.5 block text-xs font-normal text-subtle">The same animation on your name at the top of About.</span>
            </span>
            <input type="checkbox" checked={hero.onAbout} disabled={readOnly} onChange={(e) => set("onAbout", e.target.checked)} className="size-4 accent-[rgb(var(--accent))]" />
          </label>
        </div>
        <p className="mt-4 text-xs text-subtle">
          The name is always whole when the page first shows, and screen readers and search engines always read it whole. Visitors who ask their device for less motion see it still.
        </p>
      </fieldset>

      <div data-save-bar className="fixed inset-x-0 bottom-0 z-30 border-t bg-bg/90 backdrop-blur lg:left-60">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3 sm:px-8">
          <span className="font-mono text-xs text-subtle" aria-live="polite">
            {readOnly ? "Read-only until the database is connected" : dirty ? "● Unsaved changes" : "All changes saved"}
          </span>
          <a href="/" target="_blank" rel="noopener" className={buttonClass("ghost", "md", "ml-auto")} title={dirty ? "Shows the saved hero: save first to see your changes" : undefined}>
            <ExternalLink size={15} aria-hidden="true" /> View the home page
          </a>
          <Button disabled={readOnly || saving || !dirty} onClick={save}>
            <Save size={15} aria-hidden="true" /> {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>
    </div>
  );
}
