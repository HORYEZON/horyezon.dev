/**
 * components/admin/MerchStudio.tsx — Admin → Merch → a design.
 *
 * Pick a product (T-shirt, hoodie, mug, tumbler, laptop sticker, sticker
 * sheet, cap, tote), its type and colour, and place the Logo Studio's ring
 * on it: rings or app icon, its own colours or one colour, size and
 * position. The preview is the mockup itself (components/merch/
 * MerchMockup.tsx), so what's downloaded is exactly what's shown:
 *   - PNG on the design's background, or transparent (2000 × 2000);
 *   - SVG, which stays sharp at any size.
 *
 * Saved through the admin's REST API (/api/admin/merch), which checks every
 * value against the registry (lib/admin/resources.ts).
 */
"use client";

import { Download, RotateCcw, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MerchMockup } from "@/components/merch/MerchMockup";
import { Button, buttonClass } from "@/components/ui/Button";
import { AdminApiError, adminApi } from "@/lib/admin/client";
import type { LogoStyle } from "@/lib/brand";
import type { MerchDesign } from "@/lib/content/types";
import { LOGO_COLOR_MODES, LOGO_STYLES, MERCH, MERCH_PRODUCTS, isMerchProduct, merchFileName, type MerchProduct } from "@/lib/merch";
import { cn } from "@/lib/utils";
import { AdminConfirmModal } from "./AdminConfirmModal";
import { AdminSelect } from "./AdminSelect";
import { toast } from "./toast";

export type MerchDraft = Omit<MerchDesign, "id" | "sortOrder">;

const BACKGROUNDS = ["#F4F4F6", "#1A1A1F", "#7AD6FA", "#E8D9C4", "#040205", "#FFFFFF"];
const EXPORT_SIZE = 2000;

function ColorRow({ id, label, value, swatches, onChange, disabled }: { id: string; label: string; value: string; swatches: readonly string[]; onChange: (value: string) => void; disabled?: boolean }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <div className="flex flex-wrap items-center gap-2">
        {swatches.map((swatch) => (
          <button
            key={swatch}
            type="button"
            disabled={disabled}
            onClick={() => onChange(swatch)}
            aria-label={`${label}: ${swatch}`}
            aria-pressed={value.toLowerCase() === swatch.toLowerCase()}
            className={cn("size-7 rounded-full border transition-transform hover:scale-110", value.toLowerCase() === swatch.toLowerCase() && "ring-2 ring-accent ring-offset-2 ring-offset-bg")}
            style={{ backgroundColor: swatch }}
          />
        ))}
        <input id={id} type="color" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value.toUpperCase())} className="h-8 w-10 cursor-pointer rounded border bg-transparent" />
        <span className="font-mono text-xs text-subtle">{value.toUpperCase()}</span>
      </div>
    </div>
  );
}

function Slider({ id, label, value, min, max, onChange, disabled, unit = "" }: { id: string; label: string; value: number; min: number; max: number; onChange: (value: number) => void; disabled?: boolean; unit?: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 flex justify-between text-sm font-medium">
        <span>{label}</span>
        <span className="font-mono text-xs text-subtle">
          {value}
          {unit}
        </span>
      </label>
      <input id={id} type="range" min={min} max={max} step={1} value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[rgb(var(--accent))]" />
    </div>
  );
}

/** The preview as an SVG file's text, with or without its background. */
function svgText(svg: SVGSVGElement, transparent: boolean): string {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  if (transparent) copy.querySelector("[data-merch-bg]")?.remove();
  copy.setAttribute("width", String(EXPORT_SIZE));
  copy.setAttribute("height", String(EXPORT_SIZE));
  copy.removeAttribute("class");
  return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(copy)}`;
}

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

async function svgToPng(text: string): Promise<Blob> {
  const image = new Image();
  const url = URL.createObjectURL(new Blob([text], { type: "image/svg+xml" }));
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("The picture couldn't be drawn."));
      image.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = EXPORT_SIZE;
    canvas.height = EXPORT_SIZE;
    canvas.getContext("2d")!.drawImage(image, 0, 0, EXPORT_SIZE, EXPORT_SIZE);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No PNG."))), "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function MerchStudio({ id, initial, logo, readOnly }: { id: string | null; initial: MerchDraft; logo: LogoStyle; readOnly: boolean }) {
  const router = useRouter();
  const [design, setDesign] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);
  const dirty = JSON.stringify(design) !== JSON.stringify(saved);
  const product: MerchProduct = isMerchProduct(design.product) ? design.product : "tee";
  const meta = MERCH[product];

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = <K extends keyof MerchDraft>(key: K, value: MerchDraft[K]) => setDesign((current) => ({ ...current, [key]: value }));

  function pickProduct(next: MerchProduct) {
    // A new product starts in its own usual colour and first type.
    setDesign((current) => ({ ...current, product: next, variant: MERCH[next].variants[0].value, color: MERCH[next].color }));
  }

  async function save() {
    setSaving(true);
    try {
      if (id) {
        await adminApi(`/api/admin/merch/${id}`, { method: "PATCH", body: design });
        setSaved(design);
        toast.success("Saved. /merch shows it now.");
        router.refresh();
      } else {
        const { row } = await adminApi<{ row: { id: string } }>("/api/admin/merch", { method: "POST", body: design });
        setSaved(design);
        toast.success("Design saved.");
        router.replace(`/admin/merch/${row.id}`);
      }
    } catch (error) {
      toast.error(error instanceof AdminApiError ? `${error.message} ${Object.entries(error.fieldErrors).map(([key, list]) => `${key}: ${list?.[0]}`).join(" · ")}`.trim() : "Couldn't save the design.");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!id) return;
    setDeleting(true);
    try {
      await adminApi(`/api/admin/merch/${id}`, { method: "DELETE" });
      toast.success("Moved to the Trash.");
      router.push("/admin/merch");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't delete.");
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  async function download(kind: "png" | "png-clear" | "svg") {
    const svg = previewRef.current?.querySelector("svg");
    if (!svg) return;
    try {
      const text = svgText(svg, kind === "png-clear");
      const base = `${design.name || "merch"}${kind === "png-clear" ? " transparent" : ""}`;
      if (kind === "svg") saveFile(new Blob([text], { type: "image/svg+xml" }), merchFileName(base, "svg"));
      else saveFile(await svgToPng(text), merchFileName(base, "png"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't make the picture.");
    }
  }

  return (
    <div className="grid gap-6 pb-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* The preview: the mockup itself, which is also what's downloaded. */}
      <section aria-labelledby="merch-preview" className="lg:sticky lg:top-6 lg:self-start">
        <div className="overflow-hidden rounded-2xl border">
          <h2 id="merch-preview" className="sr-only">
            Preview
          </h2>
          <div ref={previewRef} data-testid="merch-preview">
            <MerchMockup design={design} logo={logo} uid="studio" withBackground title={`${design.name || "Untitled"}: ${meta.label}`} className="block aspect-square w-full" />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => download("png")}>
            <Download size={14} aria-hidden="true" /> PNG on its background
          </Button>
          <Button variant="secondary" size="sm" onClick={() => download("png-clear")}>
            <Download size={14} aria-hidden="true" /> PNG, transparent
          </Button>
          <Button variant="secondary" size="sm" onClick={() => download("svg")}>
            <Download size={14} aria-hidden="true" /> SVG
          </Button>
        </div>
        <p className="mt-2 text-xs text-subtle">Pictures are 2000 × 2000 px. The ring&rsquo;s colours and thickness come from Admin → Logo.</p>
      </section>

      <div className="space-y-6">
        <fieldset className="rounded-2xl border bg-panel/40 p-5">
          <legend className="sr-only">Product</legend>
          <h2 className="kicker">Product</h2>
          <div role="radiogroup" aria-label="Product" className="mt-4 grid grid-cols-4 gap-2">
            {MERCH_PRODUCTS.map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={product === value}
                disabled={readOnly}
                onClick={() => pickProduct(value)}
                className={cn("rounded-xl border p-1.5 text-center transition-colors", product === value ? "border-accent/70 bg-raised ring-2 ring-accent/20" : "hover:border-line-strong")}
              >
                <MerchMockup design={{ ...design, product: value, variant: MERCH[value].variants[0].value, color: MERCH[value].color }} logo={logo} uid={`pick-${value}`} className="mx-auto block size-14" />
                <span className="mt-1 block text-[11px] leading-tight text-muted">{MERCH[value].label}</span>
              </button>
            ))}
          </div>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="merch-variant" className="mb-1.5 block text-sm font-medium">
                Type
              </label>
              <AdminSelect id="merch-variant" value={design.variant} disabled={readOnly} onChange={(e) => set("variant", e.target.value)}>
                {meta.variants.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </AdminSelect>
            </div>
          </div>
          <div className="mt-5">
            <ColorRow id="merch-color" label="Colour" value={design.color} swatches={meta.swatches} onChange={(value) => set("color", value)} disabled={readOnly} />
          </div>
        </fieldset>

        <fieldset className="rounded-2xl border bg-panel/40 p-5">
          <legend className="sr-only">Logo</legend>
          <div className="flex items-center justify-between">
            <h2 className="kicker">Logo</h2>
            <button
              type="button"
              disabled={readOnly}
              onClick={() => setDesign((current) => ({ ...current, logoSize: 60, logoX: 0, logoY: 0 }))}
              className={buttonClass("ghost", "sm")}
            >
              <RotateCcw size={13} aria-hidden="true" /> Centre it
            </button>
          </div>
          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="merch-logo-style" className="mb-1.5 block text-sm font-medium">
                Which logo
              </label>
              <AdminSelect id="merch-logo-style" value={design.logoStyle} disabled={readOnly} onChange={(e) => set("logoStyle", e.target.value)}>
                {LOGO_STYLES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </AdminSelect>
            </div>
            <div>
              <label htmlFor="merch-logo-colors" className="mb-1.5 block text-sm font-medium">
                Its colours
              </label>
              <AdminSelect id="merch-logo-colors" value={design.logoColors} disabled={readOnly} onChange={(e) => set("logoColors", e.target.value)}>
                {LOGO_COLOR_MODES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </AdminSelect>
            </div>
          </div>
          {design.logoColors === "one" ? (
            <div className="mt-5">
              <ColorRow id="merch-logo-color" label="Logo colour" value={design.logoColor} swatches={["#FFFFFF", "#111114", "#7AD6FA", "#C9A227"]} onChange={(value) => set("logoColor", value)} disabled={readOnly} />
            </div>
          ) : null}
          <div className="mt-5 grid gap-5 sm:grid-cols-3">
            <Slider id="merch-size" label="Size" value={design.logoSize} min={10} max={100} unit="%" onChange={(value) => set("logoSize", value)} disabled={readOnly} />
            <Slider id="merch-x" label="Left ↔ right" value={design.logoX} min={-50} max={50} onChange={(value) => set("logoX", value)} disabled={readOnly} />
            <Slider id="merch-y" label="Up ↕ down" value={design.logoY} min={-50} max={50} onChange={(value) => set("logoY", value)} disabled={readOnly} />
          </div>
        </fieldset>

        <fieldset className="rounded-2xl border bg-panel/40 p-5">
          <legend className="sr-only">On the site</legend>
          <h2 className="kicker">On the site</h2>
          <div className="mt-4 grid gap-5">
            <div>
              <label htmlFor="merch-name" className="mb-1.5 block text-sm font-medium">
                Name <span className="text-down">*</span>
              </label>
              <input id="merch-name" value={design.name} maxLength={80} disabled={readOnly} onChange={(e) => set("name", e.target.value)} className="admin-input" placeholder="Ring tee" />
            </div>
            <div>
              <label htmlFor="merch-description" className="mb-1.5 block text-sm font-medium">
                Description
              </label>
              <textarea id="merch-description" value={design.description} maxLength={300} rows={2} disabled={readOnly} onChange={(e) => set("description", e.target.value)} className="admin-input" />
            </div>
            <ColorRow id="merch-background" label="Background" value={design.background} swatches={BACKGROUNDS} onChange={(value) => set("background", value)} disabled={readOnly} />
            <label className="flex items-center justify-between gap-4 rounded-lg border px-4 py-3 text-sm font-medium">
              <span>
                Published
                <span className="mt-0.5 block text-xs font-normal text-subtle">On /merch. Off keeps it as a draft.</span>
              </span>
              <input type="checkbox" checked={design.published} disabled={readOnly} onChange={(e) => set("published", e.target.checked)} className="size-4 accent-[rgb(var(--accent))]" />
            </label>
          </div>
        </fieldset>
      </div>

      <div data-save-bar className="fixed inset-x-0 bottom-0 z-30 border-t bg-bg/90 backdrop-blur lg:left-60">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3 sm:px-8">
          <span className="font-mono text-xs text-subtle" aria-live="polite">
            {readOnly ? "Read-only until the database is connected" : dirty ? "● Unsaved changes" : id ? "All changes saved" : ""}
          </span>
          <Link href="/merch" target="_blank" className={buttonClass("ghost", "md", "ml-auto")}>
            View /merch
          </Link>
          {id && !readOnly ? (
            <Button variant="ghost" onClick={() => setConfirmDelete(true)} aria-label="Delete this design">
              <Trash2 size={15} aria-hidden="true" />
            </Button>
          ) : null}
          <Button disabled={readOnly || saving || (!dirty && Boolean(id)) || !design.name.trim()} onClick={save}>
            <Save size={15} aria-hidden="true" /> {saving ? "Saving…" : id ? "Save" : "Save design"}
          </Button>
        </div>
      </div>

      <AdminConfirmModal
        open={confirmDelete}
        title={`Move “${design.name}” to the Trash?`}
        description="It leaves /merch at once. You can restore it from the Trash."
        confirmLabel="Move to Trash"
        loading={deleting}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
