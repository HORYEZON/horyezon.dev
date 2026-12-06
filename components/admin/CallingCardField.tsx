/**
 * components/admin/CallingCardField.tsx — Admin → Settings → Calling Card
 * (v1.5): the card's front and back.
 *
 * Laid out like kalamari.arts' Admin → About → Media → Calling Card: two
 * tiles side by side, Front (required) and Back (optional); an empty tile is
 * the upload button, a filled one shows the picture with View, Replace and
 * Remove on hover (or focus). Uploads go to Cloudflare R2 like every other
 * picture here (lib/storage/browser.ts → uploadImage, a WebP at most 2048 px
 * across); without R2 each side takes a pasted https URL instead. Below, the
 * card as visitors will see it (components/site/CallingCard.tsx).
 *
 * The values are the form's (SettingsForm saves them with the rest of
 * `person`).
 */
"use client";

import { Eye, Loader2, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { CallingCard } from "@/components/site/CallingCard";
import { uploadImage } from "@/lib/storage/browser";
import { cn } from "@/lib/utils";
import { toast } from "./toast";

type Side = "front" | "back";

function Tile({
  side,
  value,
  onChange,
  disabled,
  uploadsEnabled,
}: {
  side: Side;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  uploadsEnabled: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const label = side === "front" ? "Front (required)" : "Back (optional)";

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await uploadImage(file, { folder: "people", maxSide: 2048, quality: 0.9 }));
      toast.success(`Calling card ${side} uploaded. Remember to save.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const iconButton = "inline-flex size-8 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80 disabled:opacity-50";

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium uppercase tracking-wider text-subtle">{label}</p>
      {value ? (
        <div className="group/card relative aspect-[7/4] overflow-hidden rounded-xl border bg-raised">
          {/* eslint-disable-next-line @next/next/no-img-element -- a preview of whatever URL is set */}
          <img src={value} alt={`Calling card ${side}`} className="size-full object-cover" />
          <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/0 opacity-0 transition group-hover/card:bg-black/40 group-hover/card:opacity-100 group-focus-within/card:bg-black/40 group-focus-within/card:opacity-100">
            <a href={value} target="_blank" rel="noopener noreferrer" title="View" aria-label={`View the ${side}`} className={iconButton}>
              <Eye size={14} />
            </a>
            {uploadsEnabled ? (
              <button type="button" onClick={() => fileRef.current?.click()} disabled={disabled || busy} title="Replace" aria-label={`Replace the ${side}`} className={iconButton}>
                {busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              </button>
            ) : null}
            <button type="button" onClick={() => onChange("")} disabled={disabled} title="Remove" aria-label={`Remove the ${side}`} className={cn(iconButton, "hover:bg-red-600")}>
              <X size={14} />
            </button>
          </div>
        </div>
      ) : uploadsEnabled ? (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={disabled || busy}
          className="flex aspect-[7/4] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed bg-raised/50 text-subtle transition-colors hover:border-accent/60 hover:text-fg disabled:pointer-events-none disabled:opacity-50"
        >
          {busy ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
          <span className="text-xs capitalize">{busy ? "Uploading…" : `Upload the ${side}`}</span>
        </button>
      ) : (
        <div className="flex aspect-[7/4] w-full items-center justify-center rounded-xl border-2 border-dashed bg-raised/50 px-3 text-center text-xs text-subtle">No {side} yet</div>
      )}
      {/* Without R2 (or to use a picture hosted elsewhere): the address itself. */}
      {!uploadsEnabled ? (
        <input
          aria-label={`Calling card ${side}: picture URL`}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Paste a URL (https://…)"
          className="admin-input"
        />
      ) : null}
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
    </div>
  );
}

export function CallingCardField({
  front,
  back,
  onChange,
  disabled,
  uploadsEnabled,
  name,
  error,
}: {
  front: string;
  back: string;
  onChange: (side: Side, value: string) => void;
  disabled: boolean;
  uploadsEnabled: boolean;
  name: string;
  error?: string;
}) {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Tile side="front" value={front} onChange={(value) => onChange("front", value)} disabled={disabled} uploadsEnabled={uploadsEnabled} />
        <Tile side="back" value={back} onChange={(value) => onChange("back", value)} disabled={disabled} uploadsEnabled={uploadsEnabled} />
      </div>
      {error ? <p className="text-xs text-down">{error}</p> : null}
      {!uploadsEnabled ? <p className="text-xs text-subtle">Uploads switch on with Cloudflare R2 (Admin → System); until then, paste each picture&apos;s address.</p> : null}
      {back && !front ? <p className="text-xs text-warn">Add the front too: a card shows only with its front.</p> : null}
      {front ? (
        <div className="max-w-sm">
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-subtle">As visitors see it</p>
          <CallingCard front={front} back={back || null} name={name} />
          {back ? <p className="mt-2 text-xs text-subtle">With both sides, it turns over by itself until a visitor flips it.</p> : null}
        </div>
      ) : null}
    </div>
  );
}
