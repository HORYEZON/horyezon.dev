/**
 * lib/museum/watermark.ts — the corner mark on a photo saved from the Museum
 * Room ([R], v1.3): the Horyezon ring, in Admin → Logo's colours and
 * thickness, beside the words from Admin → Museum Room ("horyezon.dev"), on a
 * soft dark plate in the bottom-right corner.
 *
 * The idea is kalamari.arts' (lib/watermark/brand-watermark.ts: every saved
 * photo leads back to the site); the drawing is this site's own, with its own
 * logo instead of kalamari's QR code and navbar mark. Sized from the
 * picture's shorter side, so a phone held either way and a computer get the
 * same proportions.
 *
 * Client-only (canvas, Image).
 */
import { ringSvg, type LogoStyle } from "@/lib/brand";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The logo couldn't be drawn."));
    image.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Stamps the ring and `text` into the bottom-right corner of `canvas`. */
export async function stampWatermark(canvas: HTMLCanvasElement, logo: LogoStyle, text: string): Promise<void> {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const unit = Math.min(canvas.width, canvas.height);
  const ringSize = Math.round(unit * 0.07);
  const pad = Math.round(unit * 0.018);
  const margin = Math.round(unit * 0.03);
  const fontSize = Math.round(ringSize * 0.42);
  ctx.font = `600 ${fontSize}px "Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace`;
  const label = text.trim();
  const textWidth = label ? ctx.measureText(label).width : 0;
  const gap = label ? Math.round(ringSize * 0.32) : 0;
  const width = pad * 2 + ringSize + gap + textWidth;
  const height = pad * 2 + ringSize;
  const x = canvas.width - margin - width;
  const y = canvas.height - margin - height;

  ctx.save();
  ctx.fillStyle = "rgba(4, 2, 5, 0.55)";
  roundRect(ctx, x, y, width, height, height / 2);
  ctx.fill();

  const svg = ringSvg({ variant: "mark", background: "none", logo });
  const image = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  ctx.drawImage(image, x + pad, y + pad, ringSize, ringSize);

  if (label) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + pad + ringSize + gap, y + height / 2);
  }
  ctx.restore();
}

/** The saved photo's file name: horyezon-museum-2026-12-05-1530.png. */
export function photoFileName(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `horyezon-museum-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.png`;
}
