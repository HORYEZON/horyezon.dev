/**
 * components/museum/hud/ScreenshotCapture.tsx — "Save photo" ([R]) from
 * inside the <Canvas>.
 *
 * Ported from kalamari.arts (gallery/museum/components/ScreenshotCapture.tsx):
 * the canvas is only reachable inside <Canvas>, the button lives outside, so
 * this puts the capture function into `captureRef`. It draws the scene again
 * right before reading the pixels (WebGL may already have thrown the last
 * frame away, and keeping it would cost every frame), copies it onto a plain
 * canvas with the Filter Vision look the visitor sees, stamps the watermark
 * (lib/museum/watermark.ts) and hands over a PNG: the share sheet on a phone
 * (so it lands in Photos), a download elsewhere.
 */
"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, type MutableRefObject } from "react";
import type { LogoStyle } from "@/lib/brand";
import { photoFileName, stampWatermark } from "@/lib/museum/watermark";
import { renderCameraRef } from "./renderCamera";

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ScreenshotCapture({
  captureRef,
  logo,
  watermarkText,
  filterCss,
  onDone,
}: {
  captureRef: MutableRefObject<(() => void) | null>;
  logo: LogoStyle;
  watermarkText: string;
  /** The Filter Vision look on screen, as a CSS filter, or null. */
  filterCss: string | null;
  /** What to tell the visitor afterwards. */
  onDone: (text: string) => void;
}) {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    captureRef.current = () => {
      void (async () => {
        try {
          // Synchronous with the read below: an await in between would let
          // the browser discard the frame again (kalamari's note).
          gl.render(scene, renderCameraRef.current ?? camera);
          const source = gl.domElement;
          const canvas = document.createElement("canvas");
          canvas.width = source.width;
          canvas.height = source.height;
          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("no 2d context");
          // The look applies to the room, not to the watermark.
          if (filterCss) ctx.filter = filterCss;
          ctx.drawImage(source, 0, 0);
          ctx.filter = "none";
          try {
            await stampWatermark(canvas, logo, watermarkText);
          } catch {
            // A photo without its watermark beats no photo.
          }
          const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
          if (!blob) throw new Error("no blob");
          const name = photoFileName();
          const file = new File([blob], name, { type: "image/png" });
          const coarse = window.matchMedia("(pointer: coarse)").matches;
          if (coarse && navigator.canShare?.({ files: [file] })) {
            try {
              await navigator.share({ files: [file], title: "The Museum Room, horyezon.dev" });
              onDone("Photo shared.");
              return;
            } catch (error) {
              if (error instanceof DOMException && error.name === "AbortError") return;
            }
          }
          download(blob, name);
          onDone("Photo saved.");
        } catch {
          onDone("Couldn't save the photo. Try again.");
        }
      })();
    };
    return () => {
      captureRef.current = null;
    };
  }, [gl, scene, camera, captureRef, logo, watermarkText, filterCss, onDone]);

  return null;
}
