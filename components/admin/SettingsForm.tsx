/**
 * components/admin/SettingsForm.tsx — Admin → Settings.
 *
 * Edits the one site-settings document (lib/content/site.ts): who you are,
 * availability, links, SEO, and which sections and features the site shows.
 * Fields reuse FieldInput, so they look and behave like every other form.
 * Saved with PATCH /api/admin/settings, sending only what this page edits
 * (OWN_SECTIONS, and of `person` everything but the name, title and pitch,
 * which Admin → Hero edits). The server merges each section field by field,
 * so a save here never puts back older values from Ask Rye, Logo, Entrance
 * or Hero.
 *
 * The Calling Card (v1.5) has its own block after "You" (CallingCardField,
 * laid out like kalamari.arts'); its two pictures are `person` fields.
 */
"use client";

import { ArrowDown, ArrowUp, Plus, Save, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { AdminApiError, adminApi } from "@/lib/admin/client";
import type { Field } from "@/lib/admin/resources";
import type { SiteSettings } from "@/lib/content/site";
import { ICON_NAMES } from "@/lib/icons";
import { cn } from "@/lib/utils";
import { AdminSelect } from "./AdminSelect";
import { CallingCardField } from "./CallingCardField";
import { FieldInput } from "./FieldInput";
import { toast } from "./toast";

type PathField = Field & { path: string };

const f = (path: string, label: string, type: Field["type"], extra: Partial<Field> = {}): PathField => ({
  path,
  name: path.split(".").pop()!,
  label,
  type,
  ...extra,
});

const SECTIONS: Array<{ heading: string; description?: string; fields: PathField[] }> = [
  {
    heading: "You",
    description: "Your full name, title and pitch (the home page's first screen, and the top of About) are in Admin → Hero, with the name's animation.",
    fields: [
      f("person.knownAs", "Short name", "text", { required: true, half: true, help: "Used in running text: “Ryan Briz”." }),
      f("person.location", "Location", "text", { half: true }),
      f("person.email", "Public email", "email", { half: true, help: "Empty hides it; the contact form still works." }),
      f("person.bio", "Bio", "markdown", { help: "The About page. Markdown." }),
      f("person.photo", "Photo", "image", { help: "Square works best." }),
      f("person.resumeUrl", "Résumé (PDF)", "image", { help: "Upload a PDF or paste its URL. Shown as a download on About." }),
    ],
  },
  {
    heading: "Brand",
    fields: [
      f("brand.company", "Company name", "text", { required: true, half: true }),
      f("brand.shortName", "Short name", "text", { required: true, half: true, help: "The header's wordmark." }),
    ],
  },
  {
    heading: "Availability",
    fields: [
      f("availability.status", "Status", "select", {
        required: true,
        half: true,
        options: [
          { value: "open", label: "Open (green)" },
          { value: "limited", label: "Limited (amber)" },
          { value: "closed", label: "Closed (grey)" },
        ],
      }),
      f("availability.note", "What it says", "text", { required: true, half: true, placeholder: "Available for new projects" }),
    ],
  },
  {
    heading: "Search engines & sharing",
    fields: [
      f("seo.title", "Site title", "text", { required: true }),
      f("seo.description", "Description", "textarea", { required: true, help: "About 150 characters: what search results show under the title." }),
      f("seo.keywords", "Keywords", "tags"),
    ],
  },
  {
    heading: "Home page sections",
    description: "Each also hides itself when it has nothing to show.",
    fields: [
      f("home.showServices", "What Horyezon builds", "boolean"),
      f("home.showShipLog", "Ship log", "boolean"),
      f("home.showStack", "Stack", "boolean"),
      f("home.showExperience", "Experience", "boolean"),
      f("home.showTestimonials", "Testimonials", "boolean"),
    ],
  },
  {
    heading: "Features",
    description: "Off hides the page and every link to it.",
    fields: [
      f("features.museum", "Museum Room", "boolean"),
      f("features.arcade", "Arcade", "boolean"),
      f("features.assistant", "Ask Rye", "boolean"),
      f("features.status", "Status page", "boolean"),
      f("features.gear", "Gear & workspace", "boolean"),
      f("features.marquee", "Marquee", "boolean", { help: "The strip of Admin → Marquee's lines under the header." }),
      f("features.visitorCount", "Visitor count", "boolean", { help: "“1,234 visitors” in the footer: each browser counted once." }),
      f("features.merch", "Merch", "boolean", { help: "The /merch page with your published designs (Admin → Merch)." }),
      f("features.installApp", "Install the app", "boolean", { help: "The footer's “Install the app” button, and pages that open offline once seen." }),
    ],
  },
];

function getPath(object: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((value, key) => (value && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined), object);
}

function setPath<T>(object: T, path: string, value: unknown): T {
  const [head, ...rest] = path.split(".");
  const current = (object as Record<string, unknown>)[head];
  return { ...object, [head]: rest.length ? setPath(current ?? {}, rest.join("."), value) : value } as T;
}

/** Form values for optional strings are "", the schema wants null back. */
/** The person's fields Admin → Hero edits (left out of this page's save). */
const HERO_PERSON_FIELDS = ["name", "title", "pitch"];

/** The sections this page edits; the others have their own admin pages. */
const OWN_SECTIONS = ["brand", "person", "availability", "socials", "seo", "home", "features"] as const;

function normalize(settings: SiteSettings): SiteSettings {
  const blank = (v: string | null) => (v && v.trim() ? v : null);
  const person = settings.person;
  return {
    ...settings,
    person: {
      ...person,
      email: blank(person.email),
      photo: blank(person.photo),
      resumeUrl: blank(person.resumeUrl),
      callingCardFront: blank(person.callingCardFront),
      callingCardBack: blank(person.callingCardBack),
    },
  };
}

export function SettingsForm({ initial, readOnly, uploadsEnabled }: { initial: SiteSettings; readOnly: boolean; uploadsEnabled: boolean }) {
  const router = useRouter();
  const [settings, setSettings] = useState<SiteSettings>(initial);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function update(path: string, value: unknown) {
    setSettings((current) => setPath(current, path, value));
    setDirty(true);
    if (errors[path]) setErrors((current) => ({ ...current, [path]: undefined }));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      // Only this page's sections, and not the person's name, title or pitch (Admin → Hero).
      const all = normalize(settings);
      const mine: Record<string, unknown> = Object.fromEntries(OWN_SECTIONS.map((name) => [name, all[name]]));
      mine.person = Object.fromEntries(Object.entries(all.person).filter(([key]) => !HERO_PERSON_FIELDS.includes(key)));
      await adminApi("/api/admin/settings", { method: "PATCH", body: mine });
      toast.success("Settings saved. The site shows them now.");
      setDirty(false);
      router.refresh();
    } catch (error) {
      if (error instanceof AdminApiError) {
        setErrors(Object.fromEntries(Object.entries(error.fieldErrors).map(([key, list]) => [key, list?.[0]])));
        toast.error(error.message);
      } else {
        toast.error("Couldn't save the settings.");
      }
    } finally {
      setSaving(false);
    }
  }

  const socials = settings.socials;
  const setSocials = (next: SiteSettings["socials"]) => update("socials", next);

  return (
    <form onSubmit={save} className="space-y-6 pb-28" noValidate>
      {SECTIONS.map((section, sectionIndex) => (
        <Fragment key={section.heading}>
        <fieldset className="rounded-2xl border bg-panel/40 p-5 sm:p-6">
          <legend className="sr-only">{section.heading}</legend>
          <h2 className="kicker">{section.heading}</h2>
          {section.description ? <p className="mt-1 text-xs text-subtle">{section.description}</p> : null}
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            {section.fields.map((field) => {
              const isSwitch = field.type === "boolean";
              const error = errors[field.path];
              return (
                <div key={field.path} className={cn(!field.half && !isSwitch && "md:col-span-2", isSwitch && "flex items-center justify-between gap-4 rounded-lg border px-4 py-3")}>
                  <label htmlFor={`field-${field.name}`} className={cn("block text-sm font-medium", !isSwitch && "mb-1.5")}>
                    {field.label}
                    {field.required ? <span className="text-down"> *</span> : null}
                  </label>
                  <FieldInput
                    field={field}
                    value={getPath(settings, field.path) ?? ""}
                    onChange={(value) => update(field.path, value)}
                    disabled={readOnly}
                    uploadsEnabled={uploadsEnabled}
                    folder={field.path === "person.resumeUrl" ? "resume" : "people"}
                  />
                  {!isSwitch && (field.help || error) ? <p className={cn("mt-1.5 text-xs", error ? "text-down" : "text-subtle")}>{error ?? field.help}</p> : null}
                </div>
              );
            })}
          </div>
        </fieldset>
        {/* Right after "You": the Calling Card (v1.5). */}
        {sectionIndex === 0 ? (
          <fieldset className="rounded-2xl border bg-panel/40 p-5 sm:p-6">
            <legend className="sr-only">Calling Card</legend>
            <h2 className="kicker">Calling Card</h2>
            <p className="mt-1 text-xs text-subtle">
              Your card&apos;s front, and its back if it has one. Visitors flip and download it on About, and it hangs on the Museum Room&apos;s wall (move and resize it in Admin → Museum Room → Scene editor).
            </p>
            <div className="mt-5">
              <CallingCardField
                front={settings.person.callingCardFront ?? ""}
                back={settings.person.callingCardBack ?? ""}
                onChange={(side, value) => update(side === "front" ? "person.callingCardFront" : "person.callingCardBack", value)}
                disabled={readOnly}
                uploadsEnabled={uploadsEnabled}
                name={settings.person.knownAs}
                error={errors["person.callingCardFront"] ?? errors["person.callingCardBack"]}
              />
            </div>
          </fieldset>
        ) : null}
        </Fragment>
      ))}

      <fieldset className="rounded-2xl border bg-panel/40 p-5 sm:p-6">
        <legend className="sr-only">Social links</legend>
        <h2 className="kicker">Social links</h2>
        <p className="mt-1 text-xs text-subtle">The header palette, the footer, About and Contact. The first one also gets a button in the closing call to action.</p>
        <div className="mt-5 space-y-3">
          {socials.map((social, index) => (
            <div key={index} className="grid gap-2 sm:grid-cols-[9rem_1fr_9rem_auto]">
              <input aria-label={`Link ${index + 1} label`} value={social.label} disabled={readOnly} onChange={(e) => setSocials(socials.map((s, i) => (i === index ? { ...s, label: e.target.value } : s)))} className="admin-input" placeholder="LinkedIn" />
              <input aria-label={`Link ${index + 1} URL`} value={social.url} disabled={readOnly} onChange={(e) => setSocials(socials.map((s, i) => (i === index ? { ...s, url: e.target.value } : s)))} className="admin-input" placeholder="https://…" />
              <AdminSelect aria-label={`Link ${index + 1} icon`} value={social.icon} disabled={readOnly} icon={<Icon name={social.icon} size={14} />} onChange={(e) => setSocials(socials.map((s, i) => (i === index ? { ...s, icon: e.target.value as typeof s.icon } : s)))}>
                {ICON_NAMES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </AdminSelect>
              <div className="flex gap-0.5">
                <Button size="sm" variant="ghost" disabled={readOnly || index === 0} onClick={() => setSocials(socials.map((s, i, all) => (i === index - 1 ? all[index] : i === index ? all[index - 1] : s)))} aria-label={`Move link ${index + 1} up`}>
                  <ArrowUp size={14} />
                </Button>
                <Button size="sm" variant="ghost" disabled={readOnly || index === socials.length - 1} onClick={() => setSocials(socials.map((s, i, all) => (i === index + 1 ? all[index] : i === index ? all[index + 1] : s)))} aria-label={`Move link ${index + 1} down`}>
                  <ArrowDown size={14} />
                </Button>
                <Button size="sm" variant="ghost" disabled={readOnly} onClick={() => setSocials(socials.filter((_, i) => i !== index))} aria-label={`Remove link ${index + 1}`}>
                  <X size={14} />
                </Button>
              </div>
              {Object.entries(errors).filter(([key]) => key.startsWith(`socials.${index}.`)).map(([key, message]) => (
                <p key={key} className="text-xs text-down sm:col-span-4">
                  {message}
                </p>
              ))}
            </div>
          ))}
          <Button size="sm" variant="secondary" disabled={readOnly} onClick={() => setSocials([...socials, { label: "", url: "", icon: "globe" }])}>
            <Plus size={14} /> Add a link
          </Button>
        </div>
      </fieldset>

      <div data-save-bar className="fixed inset-x-0 bottom-0 z-30 border-t bg-bg/90 backdrop-blur lg:left-60">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3 sm:px-8">
          <span className="font-mono text-xs text-subtle" aria-live="polite">
            {readOnly ? "Read-only until the database is connected" : dirty ? "● Unsaved changes" : "All changes saved"}
          </span>
          <Button type="submit" disabled={readOnly || saving} className="ml-auto">
            <Save size={15} /> {saving ? "Saving…" : "Save settings"}
          </Button>
        </div>
      </div>
    </form>
  );
}
