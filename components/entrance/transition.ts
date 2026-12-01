/**
 * components/entrance/transition.ts — how the Entrance gives way to the site.
 *
 * Every effect works on the overlay element itself: its content is hidden,
 * it becomes a plain sheet of `color`, and that sheet goes away to show the
 * home page already waiting underneath. Web Animations and a canvas only,
 * no library. Visitors who ask for reduced motion get "none".
 *
 *   pixels  the sheet dissolves in squares, in random order
 *   fade    it fades out
 *   iris    it closes into the centre, like a lens
 *   blinds  it folds away in horizontal strips, top to bottom
 *   none    it's simply gone
 */
import type { EntranceSettings } from "@/lib/content/site";

export type EntranceEffect = EntranceSettings["effect"];

/** Fisher–Yates: every order equally likely. Exported for the tests. */
export function shuffled(count: number, random: () => number = Math.random): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** The square grid for the pixel effect: blocks of about 1/24 of the shorter side, at least 24 px. */
export function pixelGrid(width: number, height: number) {
  const size = Math.max(24, Math.round(Math.min(width, height) / 24));
  return { size, cols: Math.ceil(width / size), rows: Math.ceil(height / size) };
}

function pixels(sheet: HTMLElement, color: string, duration: number): Promise<void> {
  const { width, height } = sheet.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * ratio);
  canvas.height = Math.ceil(height * ratio);
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve();
  ctx.scale(ratio, ratio);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
  sheet.appendChild(canvas);
  sheet.style.background = "transparent";

  const { size, cols, rows } = pixelGrid(width, height);
  const order = shuffled(cols * rows);
  return new Promise((resolve) => {
    const start = performance.now();
    let cleared = 0;
    const frame = (now: number) => {
      const target = Math.min(order.length, Math.round(((now - start) / duration) * order.length));
      for (; cleared < target; cleared++) {
        const cell = order[cleared];
        // A hair wider than the cell, so no seams of colour stay between squares.
        ctx.clearRect((cell % cols) * size - 0.5, Math.floor(cell / cols) * size - 0.5, size + 1, size + 1);
      }
      if (cleared < order.length) requestAnimationFrame(frame);
      else resolve();
    };
    requestAnimationFrame(frame);
  });
}

function blinds(sheet: HTMLElement, color: string, duration: number): Promise<void> {
  const strips = 10;
  sheet.style.background = "transparent";
  const animations = Array.from({ length: strips }, (_, i) => {
    const strip = document.createElement("div");
    strip.style.cssText = `position:absolute;left:0;right:0;top:${(i * 100) / strips}%;height:${100 / strips + 0.2}%;background:${color};transform-origin:top`;
    sheet.appendChild(strip);
    return strip.animate([{ transform: "scaleY(1)" }, { transform: "scaleY(0)" }], {
      duration: duration * 0.55,
      delay: (duration * 0.45 * i) / strips,
      easing: "cubic-bezier(.6,0,.4,1)",
      fill: "forwards",
    }).finished;
  });
  return Promise.all(animations).then(() => undefined);
}

/** Plays `effect` on the overlay, then resolves; the caller hides the overlay. */
export async function playTransition(sheet: HTMLElement, effect: EntranceEffect, color: string): Promise<void> {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (effect === "none" || reduced || typeof sheet.animate !== "function") return;

  // The content goes; the sheet stays as one colour for the effect to work on.
  for (const child of Array.from(sheet.children)) (child as HTMLElement).style.visibility = "hidden";
  sheet.style.background = color;

  try {
    if (effect === "fade") await sheet.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 650, easing: "ease", fill: "forwards" }).finished;
    else if (effect === "iris") await sheet.animate([{ clipPath: "circle(150% at 50% 50%)" }, { clipPath: "circle(0% at 50% 50%)" }], { duration: 850, easing: "cubic-bezier(.7,0,.3,1)", fill: "forwards" }).finished;
    else if (effect === "blinds") await blinds(sheet, color, 900);
    else if (effect === "pixels") await pixels(sheet, color, 850);
  } catch {
    // An interrupted animation still ends the Entrance.
  }
}
