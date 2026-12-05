/**
 * components/museum/hud/Share360Modal.tsx — hands a fresh 360° photo of the
 * Museum Room to the visitor.
 *
 * Ported from kalamari.arts (gallery/museum/components/Share360Modal.tsx)
 * without framer-motion, in the room's look. Three ways out:
 *   Share…    the phone's share sheet with the JPEG (Facebook's app keeps its
 *             360° tag, so the post is a real draggable 360°); only where the
 *             browser can share files;
 *   Download  the same JPEG; uploaded as a photo on Facebook it's a 360° too;
 *   Copy link the Museum Room's address, for the caption.
 * The preview is the flat picture: a 360° looks stretched laid out flat, and
 * the note says so. Drawn inside the room's frame, so it shows in full
 * screen and turns with landscape mode.
 */
"use client";

import { Download, Link2, Share2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";
import { canShareFile, downloadPanorama, roomShareUrl, shareViaSheet, type Panorama360Result } from "@/lib/museum/panorama360";

export function Share360Modal({ result, onClose }: { result: Panorama360Result; onClose: () => void }) {
  useLockBodyScroll(true);
  const [note, setNote] = useState<string | null>(null);
  const canShare = canShareFile(result.blob, result.fileName);

  useEffect(() => () => URL.revokeObjectURL(result.previewUrl), [result.previewUrl]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function share() {
    try {
      const outcome = await shareViaSheet(result, "The Museum Room in 360°", `A 360° look around the Museum Room at ${roomShareUrl()}`);
      if (outcome === "shared") setNote("Shared.");
    } catch {
      setNote("Couldn't open the share sheet. Download it instead.");
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(roomShareUrl());
      setNote("Link copied.");
    } catch {
      setNote(roomShareUrl());
    }
  }

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Your 360° photo" className="relative w-full max-w-xl rounded-2xl border border-white/10 bg-[#0b0a0e] p-4 text-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-2 top-2 inline-flex size-9 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white">
          <X size={16} />
        </button>
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/60">360° photo</p>
        <h2 className="mt-1 text-lg font-semibold">The Museum Room, all the way round</h2>
        {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL, not a site image */}
        <img src={result.previewUrl} alt="The Museum Room, all the way round, laid out flat" width={1024} height={512} className="mt-3 max-h-[38vh] w-full rounded-lg object-cover" />
        <p className="mt-2 text-xs text-white/60">It looks stretched laid out flat. Posted as a photo on Facebook (or opened in Google Photos), you can drag around it.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {canShare ? (
            <button type="button" onClick={() => void share()} className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-sm font-medium text-black hover:bg-white/85">
              <Share2 size={15} /> Share
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              downloadPanorama(result);
              setNote("Downloaded.");
            }}
            className={canShare ? "inline-flex h-10 items-center gap-2 rounded-lg border border-white/20 px-4 text-sm hover:bg-white/10" : "inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-sm font-medium text-black hover:bg-white/85"}
          >
            <Download size={15} /> Download
          </button>
          <button type="button" onClick={() => void copyLink()} className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/20 px-4 text-sm hover:bg-white/10">
            <Link2 size={15} /> Copy link
          </button>
        </div>
        {note ? (
          <p role="status" className="mt-3 text-xs text-white/70">
            {note}
          </p>
        ) : null}
      </div>
    </div>
  );
}
