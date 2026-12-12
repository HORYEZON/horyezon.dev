/**
 * components/admin/ResourceForm.tsx — the add / edit form for any resource.
 *
 * Built from the resource's description (lib/admin/resources.ts): its
 * sections, fields, labels and help. Saves through the admin API, shows the
 * server's field errors under the right fields, and warns before leaving
 * with unsaved changes.
 */
"use client";

import { ArrowLeft, ExternalLink, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { AdminApiError, adminApi } from "@/lib/admin/client";
import { emptyFormValues, toFormValues, writableValues, type FormValues } from "@/lib/admin/form-values";
import { getResource, rowTitle } from "@/lib/admin/resources";
import { cn, slugify } from "@/lib/utils";
import { AdminConfirmModal } from "./AdminConfirmModal";
import { FieldInput } from "./FieldInput";
import { toast } from "./toast";

type Row = Record<string, unknown> & { id: string };

type ResourceFormProps = {
  resourceKey: string;
  /** The row being edited; null for a new one. */
  row: Row | null;
  /** No database: show the values, but saving is off. */
  readOnly: boolean;
  uploadsEnabled: boolean;
  projects: Array<{ slug: string; name: string }>;
};

const FOLDERS: Record<string, "projects" | "people" | "misc"> = { projects: "projects", testimonials: "people" };

export function ResourceForm({ resourceKey, row, readOnly, uploadsEnabled, projects }: ResourceFormProps) {
  const resource = getResource(resourceKey)!;
  const router = useRouter();
  const isNew = row === null;
  const [values, setValues] = useState<FormValues>(() => (row ? toFormValues(resource, row) : emptyFormValues(resource)));
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  // A new row's slug follows its name until the slug is edited by hand.
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function set(name: string, value: unknown) {
    setValues((current) => {
      const next = { ...current, [name]: value };
      const slugField = resource.fields.find((field) => field.type === "slug" && field.from === name);
      if (slugField && !slugTouched) next[slugField.name] = slugify(String(value));
      return next;
    });
    if (resource.fields.find((field) => field.name === name)?.type === "slug") setSlugTouched(true);
    setDirty(true);
    if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const body = writableValues(resource, values);
      if (isNew) {
        const { row: created } = await adminApi<{ row: Row }>(`/api/admin/${resource.key}`, { method: "POST", body });
        toast.success(`${resource.singular} added.`);
        setDirty(false);
        router.push(`/admin/${resource.key}/${created.id}`);
      } else {
        await adminApi(`/api/admin/${resource.key}/${row.id}`, { method: "PATCH", body });
        toast.success("Saved. The site shows it now.");
        setDirty(false);
        router.refresh();
      }
    } catch (error) {
      if (error instanceof AdminApiError) {
        setErrors(Object.fromEntries(Object.entries(error.fieldErrors).map(([key, list]) => [key, list?.[0]])));
        toast.error(error.message);
      } else {
        toast.error("Couldn't save. Check your connection and try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function moveToTrash() {
    if (!row) return;
    setDeleting(true);
    try {
      await adminApi(`/api/admin/${resource.key}/${row.id}`, { method: "DELETE" });
      toast.success("Moved to the Trash.");
      setDirty(false);
      router.push(`/admin/${resource.key}`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't delete.");
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  const publicHref = !isNew && resource.publicHref ? resource.publicHref(row) : null;
  const fieldsByName = new Map(resource.fields.map((field) => [field.name, field]));

  return (
    <form onSubmit={save} className="space-y-6 pb-28" noValidate>
      {resource.sections.map(([heading, names]) => (
        <fieldset key={heading} className="rounded-2xl border bg-panel/40 p-5 sm:p-6">
          <legend className="sr-only">{heading}</legend>
          <h2 className="kicker mb-5">{heading}</h2>
          <div className="grid gap-5 md:grid-cols-2">
            {names.map((name) => {
              const field = fieldsByName.get(name)!;
              const error = errors[name];
              const helpId = field.help || error ? `field-${name}-help` : undefined;
              const isSwitch = field.type === "boolean";
              return (
                <div key={name} className={cn(!field.half && "md:col-span-2", isSwitch && "flex items-center justify-between gap-4 rounded-lg border px-4 py-3")}>
                  <label htmlFor={`field-${name}`} className={cn("block text-sm font-medium text-fg", !isSwitch && "mb-1.5")}>
                    {field.label}
                    {field.required ? <span className="text-down"> *</span> : null}
                    {isSwitch && field.help ? <span className="mt-0.5 block text-xs font-normal text-subtle">{field.help}</span> : null}
                  </label>
                  <FieldInput
                    field={field}
                    value={values[name]}
                    onChange={(value) => set(name, value)}
                    disabled={readOnly}
                    uploadsEnabled={uploadsEnabled}
                    folder={FOLDERS[resource.key] ?? "misc"}
                    projects={projects}
                    describedBy={helpId}
                  />
                  {!isSwitch && (field.help || error) ? (
                    <p id={helpId} className={cn("mt-1.5 text-xs", error ? "text-down" : "text-subtle")}>
                      {error ?? field.help}
                    </p>
                  ) : null}
                  {isSwitch && error ? <p className="text-xs text-down">{error}</p> : null}
                </div>
              );
            })}
          </div>
        </fieldset>
      ))}

      {/* The action bar stays in reach at the bottom of the screen. */}
      <div data-save-bar className="fixed inset-x-0 bottom-0 z-30 border-t bg-bg/90 backdrop-blur lg:left-60">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-5 py-3 sm:px-8">
          <Link href={`/admin/${resource.key}`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
            <ArrowLeft size={15} /> {resource.label}
          </Link>
          <span className="ml-auto font-mono text-xs text-subtle" aria-live="polite">
            {readOnly ? "Read-only until the database is connected" : dirty ? "● Unsaved changes" : isNew ? "" : "All changes saved"}
          </span>
          {publicHref ? (
            <ButtonLink href={publicHref} variant="ghost" size="sm" target="_blank">
              <ExternalLink size={14} /> View on site
            </ButtonLink>
          ) : null}
          {!isNew && !readOnly ? (
            <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(true)} className="text-down hover:text-down">
              <Trash2 size={14} /> Delete
            </Button>
          ) : null}
          <Button type="submit" disabled={readOnly || saving}>
            <Save size={15} /> {saving ? "Saving…" : isNew ? `Add ${resource.singular.toLowerCase()}` : "Save"}
          </Button>
        </div>
      </div>

      <AdminConfirmModal
        open={confirmDelete}
        title={`Move “${row ? rowTitle(resource, row) : ""}” to the Trash?`}
        description="It leaves the site at once. You can restore it from the Trash."
        confirmLabel="Move to Trash"
        loading={deleting}
        onConfirm={moveToTrash}
        onCancel={() => setConfirmDelete(false)}
      />
    </form>
  );
}
