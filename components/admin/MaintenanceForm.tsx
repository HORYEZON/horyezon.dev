/**
 * components/admin/MaintenanceForm.tsx — Admin → Maintenance (v1.4):
 * horyezon.dev's own maintenance mode.
 *
 * Laid out like kalamari.arts' Settings → Maintenance Mode (also
 * scriptovernovel.music's and KStudio's): a warning while something is
 * actually offline, the whole-site switch, a switch per page with "All
 * offline" / "All online", the message, and a live preview that is the real
 * maintenance page (components/site/MaintenancePage.tsx). Everything waits
 * for Save, and the Save button says what it will do.
 *
 * Saved as the `maintenance` section of the site settings (PATCH
 * /api/admin/settings { maintenance }); the save refreshes every public page.
 * How the ring turns and glows on that page is Admin → Logo's ("Maintenance
 * page"); this form shows the saved look.
 */
"use client";

import { AlertTriangle, Save } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MaintenancePage, type MaintenancePageProps } from "@/components/site/MaintenancePage";
import { Button } from "@/components/ui/Button";
import { AdminApiError, adminApi } from "@/lib/admin/client";
import {
  DEFAULT_MAINTENANCE_MESSAGE,
  MAINTENANCE_PAGES,
  MAX_MAINTENANCE_MESSAGE_LENGTH,
  listPageLabels,
  sanitizeMaintenancePages,
  type MaintenanceSettings,
} from "@/lib/maintenance";
import { cn } from "@/lib/utils";
import { Switch } from "./FieldInput";
import { toast } from "./toast";

const FIELDSET = "space-y-5 rounded-2xl border bg-panel/40 p-5";

/** What's offline, in a sentence for the warning and the toast. */
function offlineSummary(settings: MaintenanceSettings): string | null {
  if (settings.enabled) return "The whole site is offline: every visitor sees the maintenance page instead.";
  const count = settings.pages.length;
  if (!count) return null;
  return `${listPageLabels(settings.pages)} ${count === 1 ? "is" : "are"} offline: visitors to ${count === 1 ? "it" : "them"} see the maintenance page, and the rest of the site is up.`;
}

export function MaintenanceForm({ initial, readOnly, page }: { initial: MaintenanceSettings; readOnly: boolean; page: Omit<MaintenancePageProps, "message" | "fullScreen" | "preview"> }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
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

  const pagesOffline = values.pages.length;
  const allOffline = pagesOffline === MAINTENANCE_PAGES.length;
  const live = offlineSummary(saved);

  const setPage = (key: string, offline: boolean) =>
    setValues((v) => ({ ...v, pages: sanitizeMaintenancePages(offline ? [...v.pages, key] : v.pages.filter((k) => k !== key)) }));

  async function save() {
    setSaving(true);
    try {
      const { settings } = await adminApi<{ settings: { maintenance: MaintenanceSettings } }>("/api/admin/settings", { method: "PATCH", body: { maintenance: values } });
      // What the server kept (a trimmed message) becomes the baseline, so the form reads clean.
      const next = settings.maintenance;
      const wasDown = Boolean(offlineSummary(saved));
      setValues(next);
      setSaved(next);
      toast.success(
        next.enabled
          ? "The site is offline now. Switch it back here when you're done."
          : next.pages.length
            ? `${listPageLabels(next.pages)} ${next.pages.length === 1 ? "is" : "are"} offline now.`
            : wasDown
              ? "The site is back up."
              : "Saved."
      );
      router.refresh();
    } catch (error) {
      toast.error(error instanceof AdminApiError ? error.message : "Couldn't save maintenance mode.");
    } finally {
      setSaving(false);
    }
  }

  const saveLabel = values.enabled
    ? "Take the site offline"
    : pagesOffline && !saved.enabled && JSON.stringify(values.pages) !== JSON.stringify(saved.pages)
      ? `Take ${pagesOffline === 1 ? "1 page" : `${pagesOffline} pages`} offline`
      : "Save";

  return (
    <div className="space-y-6 pb-28">
      {/* While something is actually offline (what's saved, not what's being edited). */}
      {live ? (
        <div role="status" className="flex items-start gap-3 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-warn" aria-hidden="true" />
          <p>
            <strong className="font-semibold">Under maintenance.</strong> {live}
          </p>
        </div>
      ) : null}

      <fieldset className={FIELDSET}>
        <legend className="sr-only">The whole site</legend>
        <h2 className="kicker">The whole site</h2>
        <div className="flex items-start justify-between gap-4 rounded-xl border p-4">
          <div>
            <label htmlFor="maintenance-enabled" className="text-sm font-medium">
              Take the whole site offline
            </label>
            <p className="mt-1 max-w-md text-xs text-subtle">
              Every public page shows the maintenance page instead. The admin keeps working, so you can always come back here and switch it off.
            </p>
          </div>
          <Switch id="maintenance-enabled" checked={values.enabled} disabled={readOnly} onChange={(enabled) => setValues((v) => ({ ...v, enabled }))} label="Take the whole site offline" />
        </div>
      </fieldset>

      <fieldset className={cn(FIELDSET, values.enabled && "opacity-60")}>
        <legend className="sr-only">Pages</legend>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="kicker">Pages</h2>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" disabled={readOnly || values.enabled || allOffline} onClick={() => setValues((v) => ({ ...v, pages: MAINTENANCE_PAGES.map((p) => p.key) }))}>
              All offline
            </Button>
            <Button size="sm" variant="ghost" disabled={readOnly || values.enabled || pagesOffline === 0} onClick={() => setValues((v) => ({ ...v, pages: [] }))}>
              All online
            </Button>
          </div>
        </div>
        <p className="text-xs text-subtle">Or take only some pages offline: visitors to them see the maintenance page with the header and footer around it, and the rest of the site stays up.</p>
        <ul className="divide-y rounded-xl border">
          {MAINTENANCE_PAGES.map((p) => {
            const offline = values.pages.includes(p.key);
            return (
              <li key={p.key} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <div className="min-w-0">
                  <label htmlFor={`maintenance-page-${p.key}`} className="text-sm font-medium">
                    {p.label}
                  </label>
                  <p className="mt-0.5 break-words font-mono text-xs text-subtle">{p.hint}</p>
                </div>
                <span className="flex items-center gap-3">
                  <span className={cn("font-mono text-[11px] uppercase tracking-wider", offline ? "text-warn" : "text-subtle")}>{offline ? "offline" : "online"}</span>
                  <Switch id={`maintenance-page-${p.key}`} checked={offline} disabled={readOnly || values.enabled} onChange={(on) => setPage(p.key, on)} label={`${p.label} offline`} />
                </span>
              </li>
            );
          })}
        </ul>
        {values.enabled ? <p className="text-xs text-warn">While the whole site is offline, every page is. These switches take over once it&apos;s back up.</p> : null}
      </fieldset>

      <fieldset className={FIELDSET}>
        <legend className="sr-only">Message</legend>
        <h2 className="kicker">Message</h2>
        <div>
          <label htmlFor="maintenance-message" className="mb-1.5 block text-sm font-medium">
            What visitors read
          </label>
          <textarea
            id="maintenance-message"
            rows={3}
            value={values.message}
            disabled={readOnly}
            maxLength={MAX_MAINTENANCE_MESSAGE_LENGTH}
            placeholder={DEFAULT_MAINTENANCE_MESSAGE}
            onChange={(e) => setValues((v) => ({ ...v, message: e.target.value }))}
            className="admin-input resize-y"
          />
          <p className="mt-1 text-xs text-subtle">
            {values.message.length}/{MAX_MAINTENANCE_MESSAGE_LENGTH}. Leave it blank for the default.
          </p>
        </div>
      </fieldset>

      <section aria-labelledby="maintenance-preview" className={FIELDSET}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="maintenance-preview" className="kicker">
            Preview
          </h2>
          <div role="radiogroup" aria-label="Preview theme" className="inline-flex rounded-lg border p-0.5 text-xs">
            {(["dark", "light"] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={theme === value}
                onClick={() => setTheme(value)}
                className={cn("rounded-md px-2.5 py-1 capitalize", theme === value ? "bg-raised text-fg" : "text-muted hover:text-fg")}
              >
                {value}
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs text-subtle">
          The page itself, with this message. How the ring turns and glows is in{" "}
          <Link href="/admin/logo" className="underline hover:text-fg">
            Admin → Logo → Maintenance page
          </Link>
          .
        </p>
        {/* A theme island, as visitors in either theme see it. */}
        <div className={cn(theme, "overflow-hidden rounded-xl border")}>
          <MaintenancePage {...page} message={values.message} fullScreen={false} preview />
        </div>
      </section>

      <div data-save-bar className="fixed inset-x-0 bottom-0 z-30 border-t bg-bg/90 backdrop-blur lg:left-60">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3 sm:px-8">
          <span className="font-mono text-xs text-subtle" aria-live="polite">
            {readOnly ? "Read-only until the database is connected" : dirty ? "● Unsaved changes" : "All changes saved"}
          </span>
          {dirty && !saving ? (
            <Button variant="ghost" className="ml-auto" onClick={() => setValues(saved)}>
              Discard
            </Button>
          ) : null}
          <a href="/" target="_blank" rel="noopener" className={cn("inline-flex h-9 items-center rounded-lg px-3 text-sm text-muted hover:text-fg", !(dirty && !saving) && "ml-auto")}>
            Open the site
          </a>
          <Button disabled={readOnly || saving || !dirty} onClick={save}>
            <Save size={15} aria-hidden="true" /> {saving ? "Saving…" : saveLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
