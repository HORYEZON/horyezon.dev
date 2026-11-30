/**
 * lib/color.ts — the little colour maths the Logo Studio needs.
 *
 * Contrast is WCAG's: relative luminance, then (lighter + 0.05) / (darker +
 * 0.05), from 1 (the same colour) to 21 (black on white). No dependencies, so
 * the admin's browser code and the server's icon drawing share it.
 */

/** "#7AD6FA" → [122, 214, 250]. Accepts #RGB too. */
export function hexToRgb(hex: string): [number, number, number] {
  let value = hex.trim().replace(/^#/, "");
  if (value.length === 3) value = value.replace(/./g, (c) => c + c);
  if (!/^[0-9a-f]{6}$/i.test(value)) throw new Error(`Not a hex colour: ${hex}`);
  const n = parseInt(value, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** WCAG relative luminance, 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two colours, 1–21. */
export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/**
 * Backgrounds that keep every one of `colors` readable (contrast ≥ minContrast),
 * best first: dark brand-friendly tones and a few light ones, so the
 * "Generate" button always has something to offer.
 */
export const BACKGROUND_PALETTE = [
  "#040205", // the logo's own black
  "#0B1020", // midnight navy
  "#111827", // slate
  "#0F2A2E", // deep teal
  "#1E1B4B", // indigo night
  "#2A0F1F", // plum
  "#0A1F14", // forest
  "#3B1D0F", // espresso
  "#1F2937", // graphite
  "#14213D", // navy
  "#FAFAFB", // paper
  "#FFF7E6", // cream
] as const;

export function suggestBackgrounds(colors: string[], minContrast = 3): string[] {
  return BACKGROUND_PALETTE.map((bg) => ({ bg, worst: Math.min(...colors.map((c) => contrast(bg, c))) }))
    .filter((entry) => entry.worst >= minContrast)
    .sort((a, b) => b.worst - a.worst)
    .map((entry) => entry.bg);
}
