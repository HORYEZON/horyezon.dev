/**
 * components/site/CallingCard.tsx — the Calling Card, as visitors see it
 * (v1.5): on About, in the Museum Room's card view, and as the admin's
 * preview in Admin → Settings.
 *
 * Ported from kalamari.arts (app/(public)/contact/ContactClient.tsx, its
 * CallingCardModal): with a back, the card turns over by itself every 2.2 s
 * until the visitor flips it, and Front / Back download each side. Here the
 * turn is CSS 3D (no animation library ships), it keeps still for visitors
 * who ask for reduced motion, and the card takes the picture's own shape
 * instead of a fixed 7:4 box.
 *
 * Downloads: the picture is drawn onto a canvas and saved as a PNG, which
 * needs the image host to allow it (R2 does, with the bucket's CORS); where
 * it doesn't, the picture opens in a new tab to save from there.
 */
"use client";

import { Download, Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const FLIP_EVERY_MS = 2200;

/** Saves `url` as `fileName`: through a canvas where the host allows it, else opens it. */
async function downloadImage(url: string, fileName: string) {
  try {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext("2d")!.drawImage(image, 0, 0);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No picture"))), "image/png"));
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export function CallingCard({
  front,
  back,
  name,
  dark = false,
  className,
}: {
  front: string;
  back: string | null;
  /** Whose card, for the pictures' descriptions. */
  name: string;
  /** On a dark backdrop whatever the theme (the Museum Room's card view). */
  dark?: boolean;
  className?: string;
}) {
  const [flipped, setFlipped] = useState(false);
  const [spinning, setSpinning] = useState(Boolean(back));
  const [aspect, setAspect] = useState(1.75);
  const [busy, setBusy] = useState<"front" | "back" | null>(null);

  // Turn over by itself until the visitor takes over (never for reduced motion).
  useEffect(() => {
    if (!back || !spinning) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setSpinning(false);
      return;
    }
    const timer = window.setInterval(() => setFlipped((f) => !f), FLIP_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [back, spinning]);

  async function save(side: "front" | "back") {
    setBusy(side);
    await downloadImage(side === "front" ? front : back!, `calling-card-${side}.png`);
    setBusy(null);
  }

  const button = cn(
    "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs transition-colors disabled:opacity-50",
    dark ? "border-white/20 bg-white/10 text-white hover:bg-white/20" : "text-muted hover:text-fg"
  );

  return (
    <div className={cn("space-y-3", className)}>
      <button
        type="button"
        disabled={!back}
        onClick={() => {
          setSpinning(false);
          setFlipped((f) => !f);
        }}
        aria-label={back ? `${name}'s calling card, ${flipped ? "back" : "front"}. Flip it` : `${name}'s calling card`}
        className="block w-full [perspective:1200px] disabled:cursor-default"
      >
        <span
          className="relative block w-full transition-transform duration-700 ease-[cubic-bezier(0.4,0,0.2,1)] [transform-style:preserve-3d]"
          style={{ aspectRatio: String(aspect), transform: flipped ? "rotateY(180deg)" : undefined }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- an uploaded picture of any shape */}
          <img
            src={front}
            alt={`${name}'s calling card, front`}
            onLoad={(e) => setAspect(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight || 1.75)}
            className="absolute inset-0 size-full rounded-xl object-cover shadow-xl ring-1 ring-black/10 [backface-visibility:hidden]"
            // Below the bio on a phone: it mustn't compete with the page's first paint.
            loading="lazy"
            decoding="async"
            draggable={false}
          />
          {back ? (
            // eslint-disable-next-line @next/next/no-img-element -- as above
            <img
              src={back}
              alt={`${name}'s calling card, back`}
              className="absolute inset-0 size-full rounded-xl object-cover shadow-xl ring-1 ring-black/10 [backface-visibility:hidden] [transform:rotateY(180deg)]"
              loading="lazy"
              decoding="async"
              draggable={false}
            />
          ) : null}
        </span>
      </button>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => void save("front")} disabled={busy !== null} className={button}>
          <Download size={13} aria-hidden="true" /> {busy === "front" ? "Saving…" : back ? "Front" : "Download"}
        </button>
        {back ? (
          <>
            <button type="button" onClick={() => void save("back")} disabled={busy !== null} className={button}>
              <Download size={13} aria-hidden="true" /> {busy === "back" ? "Saving…" : "Back"}
            </button>
            <button type="button" onClick={() => setSpinning((s) => !s)} aria-pressed={spinning} className={cn(button, "ml-auto")}>
              {spinning ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
              {spinning ? "Stop" : "Turn"}
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
