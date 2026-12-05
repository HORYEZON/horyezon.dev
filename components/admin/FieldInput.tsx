/**
 * components/admin/FieldInput.tsx — one form control per field type.
 *
 * ResourceForm and SettingsForm render every field through this, so each
 * kind of value (a date, a list, an image…) is edited the same way
 * everywhere in the admin. Field types are listed in lib/admin/resources.ts.
 */
"use client";

import { ImageIcon, Loader2, Plus, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Markdown } from "@/components/ui/Markdown";
import type { Field } from "@/lib/admin/resources";
import { uploadFile, uploadImage } from "@/lib/storage/browser";
import { cn } from "@/lib/utils";
import { DatePicker } from "@/components/ui/DatePicker";
import { AdminSelect } from "./AdminSelect";
import { toast } from "./toast";

type Folder = "projects" | "people" | "resume" | "misc";

export type FieldInputProps = {
  field: Field;
  value: unknown;
  onChange: (value: unknown) => void;
  disabled?: boolean;
  /** R2 is configured: show Upload buttons. */
  uploadsEnabled?: boolean;
  /** Where uploads from this field go. */
  folder?: Folder;
  /** For "project": the products to pick from. */
  projects?: Array<{ slug: string; name: string }>;
  /** Wired to aria-describedby by the caller. */
  describedBy?: string;
};

const str = (value: unknown) => (typeof value === "string" ? value : value == null ? "" : String(value));
const arr = (value: unknown) => (Array.isArray(value) ? (value as unknown[]) : []);

// ─── Small inputs ─────────────────────────────────────────────────────────────

/** The on/off switch every admin form uses (also Admin → Multiplayer). */
export function Switch({ id, checked, onChange, disabled, label }: { id: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label: string }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors disabled:opacity-50",
        checked ? "border-accent bg-accent" : "bg-raised"
      )}
    >
      <span className={cn("inline-block size-4 rounded-full bg-fg shadow transition-transform", checked ? "translate-x-6 bg-bg" : "translate-x-1")} />
    </button>
  );
}

function MarkdownInput({ id, value, onChange, disabled, describedBy }: { id: string; value: string; onChange: (v: string) => void; disabled?: boolean; describedBy?: string }) {
  const [preview, setPreview] = useState(false);
  return (
    <div className="rounded-lg border">
      <div className="flex items-center gap-1 border-b px-2 py-1.5" role="tablist" aria-label="Editor mode">
        {(["Write", "Preview"] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            role="tab"
            aria-selected={(mode === "Preview") === preview}
            onClick={() => setPreview(mode === "Preview")}
            className={cn("rounded-md px-2.5 py-1 text-xs", (mode === "Preview") === preview ? "bg-raised text-fg" : "text-muted hover:text-fg")}
          >
            {mode}
          </button>
        ))}
        <span className="ml-auto font-mono text-[11px] text-subtle">Markdown</span>
      </div>
      {preview ? (
        <div className="min-h-40 p-4 text-sm">{value.trim() ? <Markdown source={value} /> : <p className="text-subtle">Nothing to preview yet.</p>}</div>
      ) : (
        <textarea
          id={id}
          rows={10}
          value={value}
          disabled={disabled}
          aria-describedby={describedBy}
          onChange={(e) => onChange(e.target.value)}
          className="block w-full resize-y rounded-b-lg bg-panel px-3 py-2 font-mono text-[13px] leading-relaxed text-fg outline-none"
        />
      )}
    </div>
  );
}

function TagsInput({ id, value, onChange, disabled }: { id: string; value: string[]; onChange: (v: string[]) => void; disabled?: boolean }) {
  const [draft, setDraft] = useState("");
  const add = (text: string) => {
    const tag = text.trim().replace(/,$/, "");
    if (tag && !value.includes(tag)) onChange([...value, tag]);
    setDraft("");
  };
  return (
    <div className={cn("admin-input flex flex-wrap items-center gap-1.5 py-1.5", disabled && "opacity-60")}>
      {value.map((tag) => (
        <span key={tag} className="inline-flex items-center gap-1 rounded-md border bg-raised px-2 py-0.5 font-mono text-xs">
          {tag}
          {!disabled ? (
            <button type="button" onClick={() => onChange(value.filter((t) => t !== tag))} aria-label={`Remove ${tag}`} className="text-subtle hover:text-fg">
              <X size={12} />
            </button>
          ) : null}
        </span>
      ))}
      <input
        id={id}
        value={draft}
        disabled={disabled}
        placeholder={value.length ? "" : "Type and press Enter"}
        onChange={(e) => (e.target.value.endsWith(",") ? add(e.target.value) : setDraft(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add(draft);
          } else if (e.key === "Backspace" && !draft && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => draft && add(draft)}
        className="min-w-24 flex-1 bg-transparent py-0.5 outline-none placeholder:text-subtle"
      />
    </div>
  );
}

/** One item per line. Keeps its own text so blank lines survive while typing. */
function ListInput({ id, value, onChange, disabled, describedBy }: { id: string; value: string[]; onChange: (v: string[]) => void; disabled?: boolean; describedBy?: string }) {
  const [text, setText] = useState(value.join("\n"));
  return (
    <textarea
      id={id}
      rows={Math.min(10, Math.max(3, value.length + 1))}
      value={text}
      disabled={disabled}
      aria-describedby={describedBy}
      onChange={(e) => {
        setText(e.target.value);
        onChange(e.target.value.split("\n"));
      }}
      className="admin-input resize-y leading-relaxed"
    />
  );
}

function MetricsInput({ value, onChange, disabled }: { value: Array<{ label: string; value: string }>; onChange: (v: Array<{ label: string; value: string }>) => void; disabled?: boolean }) {
  const update = (index: number, key: "label" | "value", text: string) => onChange(value.map((m, i) => (i === index ? { ...m, [key]: text } : m)));
  return (
    <div className="space-y-2">
      {value.map((metric, index) => (
        <div key={index} className="flex gap-2">
          <input aria-label={`Number ${index + 1}`} placeholder="890+" value={metric.value} disabled={disabled} onChange={(e) => update(index, "value", e.target.value)} className="admin-input w-28" />
          <input aria-label={`Label ${index + 1}`} placeholder="Commits" value={metric.label} disabled={disabled} onChange={(e) => update(index, "label", e.target.value)} className="admin-input" />
          <Button variant="ghost" size="sm" disabled={disabled} onClick={() => onChange(value.filter((_, i) => i !== index))} aria-label={`Remove number ${index + 1}`}>
            <X size={14} />
          </Button>
        </div>
      ))}
      {value.length < 8 ? (
        <Button variant="secondary" size="sm" disabled={disabled} onClick={() => onChange([...value, { label: "", value: "" }])}>
          <Plus size={14} /> Add a number
        </Button>
      ) : null}
    </div>
  );
}

function ImageInput({
  id,
  value,
  onChange,
  disabled,
  uploadsEnabled,
  folder = "misc",
  accept = "image/*",
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  uploadsEnabled?: boolean;
  folder?: Folder;
  accept?: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const isPdf = accept === "application/pdf";

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const url = isPdf ? await uploadFile(file, file.name, folder) : await uploadImage(file, { folder });
      onChange(url);
      toast.success("Uploaded. Remember to save.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="flex items-start gap-3">
      {!isPdf ? (
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-raised">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element -- a preview of whatever URL is typed
            <img src={value} alt="" className="size-full object-cover" />
          ) : (
            <ImageIcon size={20} className="text-subtle" aria-hidden="true" />
          )}
        </div>
      ) : null}
      <div className="min-w-0 flex-1 space-y-2">
        <input
          id={id}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          placeholder={uploadsEnabled ? "Upload, or paste a URL" : "Paste a URL (https://…)"}
          className="admin-input"
        />
        <div className="flex flex-wrap items-center gap-2">
          {uploadsEnabled ? (
            <Button variant="secondary" size="sm" disabled={disabled || busy} onClick={() => fileRef.current?.click()}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              {busy ? "Uploading…" : "Upload"}
            </Button>
          ) : (
            <span className="text-xs text-subtle">Uploads switch on with Cloudflare R2 (Admin → System).</span>
          )}
          {value ? (
            <Button variant="ghost" size="sm" disabled={disabled} onClick={() => onChange("")}>
              Remove
            </Button>
          ) : null}
        </div>
        <input ref={fileRef} type="file" accept={accept} hidden onChange={(e) => onFile(e.target.files?.[0])} />
      </div>
    </div>
  );
}

// ─── Read-only facts ──────────────────────────────────────────────────────────

type ReviewItem = { label?: string; value?: string; note?: string; good?: boolean };

/** A JSON object shown as facts: plain values as a line, a `review` list as rows. */
function DetailsView({ value }: { value: unknown }) {
  const details = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const plain = Object.entries(details).filter(([, v]) => typeof v === "string" || typeof v === "number");
  const review = Array.isArray(details.review) ? (details.review as ReviewItem[]) : [];
  if (!plain.length && !review.length) return <p className="text-sm text-subtle">Nothing more was kept for this round.</p>;
  return (
    <div className="space-y-3">
      {plain.length ? <p className="font-mono text-xs text-muted">{plain.map(([k, v]) => `${k} ${v}`).join(" · ")}</p> : null}
      {review.length ? (
        <ul className="space-y-2">
          {review.map((line, i) => (
            <li key={i} className={cn("rounded-lg border px-3 py-2 text-sm", line.good ? "border-ok/40" : "")}>
              <span className="flex flex-wrap justify-between gap-x-3">
                <span className="font-medium">{line.label}</span>
                <span className="font-mono text-xs text-muted">{line.value}</span>
              </span>
              {line.note ? <span className="mt-1 block whitespace-pre-wrap text-xs text-subtle">{line.note}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

// ─── The switch ───────────────────────────────────────────────────────────────

export function FieldInput({ field, value, onChange, disabled, uploadsEnabled, folder, projects = [], describedBy }: FieldInputProps) {
  const id = `field-${field.name}`;
  const common = { id, disabled: disabled || field.readOnly, "aria-describedby": describedBy };

  switch (field.type) {
    case "textarea":
      return <textarea {...common} rows={4} value={str(value)} onChange={(e) => onChange(e.target.value)} className="admin-input resize-y leading-relaxed" />;
    case "markdown":
      return <MarkdownInput id={id} value={str(value)} onChange={onChange} disabled={common.disabled} describedBy={describedBy} />;
    case "number":
      return <input {...common} type="number" min={field.min} max={field.max} value={str(value)} onChange={(e) => onChange(e.target.value)} className="admin-input" />;
    case "boolean":
      return <Switch id={id} checked={Boolean(value)} onChange={onChange} disabled={common.disabled} label={field.label} />;
    case "select":
      return (
        <AdminSelect {...common} value={str(value)} onChange={(e) => onChange(e.target.value)}>
          {!field.required ? <option value="">—</option> : null}
          {(field.options ?? []).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </AdminSelect>
      );
    case "icon":
      return (
        <AdminSelect {...common} value={str(value)} onChange={(e) => onChange(e.target.value)} icon={<Icon name={str(value)} size={14} />}>
          {(field.options ?? []).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </AdminSelect>
      );
    case "project":
      return (
        <AdminSelect {...common} value={str(value)} onChange={(e) => onChange(e.target.value)}>
          <option value="">— none —</option>
          {projects.map((project) => (
            <option key={project.slug} value={project.slug}>
              {project.name}
            </option>
          ))}
        </AdminSelect>
      );
    case "date":
      return <DatePicker id={id} value={str(value)} onChange={onChange} disabled={common.disabled} clearable={!field.required} />;
    case "tags":
      return <TagsInput id={id} value={arr(value).map(str)} onChange={onChange} disabled={common.disabled} />;
    case "list":
      return <ListInput id={id} value={arr(value).map(str)} onChange={onChange} disabled={common.disabled} describedBy={describedBy} />;
    case "details":
      return <DetailsView value={value} />;
    case "metrics":
      return <MetricsInput value={arr(value) as Array<{ label: string; value: string }>} onChange={onChange} disabled={common.disabled} />;
    case "image":
      return (
        <ImageInput
          id={id}
          value={str(value)}
          onChange={onChange}
          disabled={common.disabled}
          uploadsEnabled={uploadsEnabled}
          folder={folder}
          accept={field.name === "resumeUrl" ? "application/pdf" : "image/*"}
        />
      );
    case "images": {
      const list = arr(value).map(str);
      return (
        <div className="space-y-3">
          {list.map((url, index) => (
            <div key={index} className="flex items-start gap-2">
              <div className="flex-1">
                <ImageInput
                  id={`${id}-${index}`}
                  value={url}
                  onChange={(next) => onChange(list.map((u, i) => (i === index ? next : u)))}
                  disabled={common.disabled}
                  uploadsEnabled={uploadsEnabled}
                  folder={folder}
                />
              </div>
              <Button variant="ghost" size="sm" onClick={() => onChange(list.filter((_, i) => i !== index))} aria-label={`Remove image ${index + 1}`}>
                <X size={14} />
              </Button>
            </div>
          ))}
          {list.length < 20 ? (
            <Button variant="secondary" size="sm" disabled={common.disabled} onClick={() => onChange([...list, ""])}>
              <Plus size={14} /> Add an image
            </Button>
          ) : null}
        </div>
      );
    }
    case "color":
      return (
        <div className="flex items-center gap-2">
          <input
            type="color"
            aria-label={`${field.label} picker`}
            value={/^#[0-9a-fA-F]{6}$/.test(str(value)) ? str(value) : "#7AD6FA"}
            disabled={common.disabled}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            className="h-9 w-12 cursor-pointer rounded-md border bg-panel p-1"
          />
          <input {...common} value={str(value)} onChange={(e) => onChange(e.target.value)} className="admin-input w-32 font-mono" />
        </div>
      );
    default:
      // text, url, email, slug
      return (
        <input
          {...common}
          type={field.type === "email" ? "email" : field.type === "url" ? "url" : "text"}
          value={str(value)}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
          className={cn("admin-input", field.type === "slug" && "font-mono")}
        />
      );
  }
}
