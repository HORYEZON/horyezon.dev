/**
 * lib/merch.ts — the Merch module's products (Admin → Merch, /merch): what
 * each one is called, its types, its usual colour, and where a logo can go
 * on it.
 *
 * Every product is drawn in code (components/merch/MerchMockup.tsx) on a
 * 1000 × 1000 canvas, so any colour works and nothing is a stock photo.
 * `print` is the area the logo is placed in: its size is a share of the
 * area's width, and its position a nudge from the area's centre.
 */

export const MERCH_PRODUCTS = ["tee", "hoodie", "mug", "tumbler", "laptop", "stickers", "cap", "tote"] as const;
export type MerchProduct = (typeof MERCH_PRODUCTS)[number];

export type PrintArea = { x: number; y: number; width: number; height: number };

export type MerchProductMeta = {
  label: string;
  /** The product's types; the first is the default. */
  variants: ReadonlyArray<{ value: string; label: string }>;
  /** A colour it usually comes in. */
  color: string;
  /** Colours offered as one-click swatches (any colour can be typed). */
  swatches: readonly string[];
  print: PrintArea;
  /** The logo sits on a die-cut sticker (white border, a soft shadow). */
  sticker?: boolean;
};

const FABRIC = ["#111114", "#F4F4F6", "#1F3A5F", "#7A1F2B", "#3B4A35", "#C9B79C", "#7AD6FA"] as const;

export const MERCH: Record<MerchProduct, MerchProductMeta> = {
  tee: {
    label: "T-shirt",
    variants: [
      { value: "crew", label: "Crew neck" },
      { value: "vneck", label: "V-neck" },
    ],
    color: "#111114",
    swatches: FABRIC,
    print: { x: 335, y: 290, width: 330, height: 330 },
  },
  hoodie: {
    label: "Hoodie",
    variants: [
      { value: "pullover", label: "Pullover" },
      { value: "zip", label: "Zip-up" },
    ],
    color: "#1C1C22",
    swatches: FABRIC,
    print: { x: 345, y: 300, width: 310, height: 250 },
  },
  mug: {
    label: "Mug",
    variants: [
      { value: "glossy", label: "Glossy" },
      { value: "matte", label: "Matte" },
    ],
    color: "#F4F4F6",
    swatches: ["#F4F4F6", "#111114", "#7AD6FA", "#E8D9C4", "#2E2E36"],
    print: { x: 290, y: 370, width: 300, height: 300 },
  },
  tumbler: {
    label: "Tumbler",
    variants: [
      { value: "steel", label: "Stainless" },
      { value: "matte", label: "Powder-coated" },
    ],
    color: "#2E2E36",
    swatches: ["#2E2E36", "#F4F4F6", "#7AD6FA", "#C9C9CF", "#3B4A35"],
    print: { x: 385, y: 420, width: 230, height: 260 },
  },
  laptop: {
    label: "Laptop sticker",
    variants: [
      { value: "glossy", label: "Glossy sticker" },
      { value: "matte", label: "Matte sticker" },
      { value: "clear", label: "Clear sticker" },
    ],
    color: "#9EA1A8",
    swatches: ["#9EA1A8", "#3A3B40", "#D8D2C8", "#1E2A3A"],
    print: { x: 220, y: 250, width: 560, height: 380 },
    sticker: true,
  },
  stickers: {
    label: "Sticker sheet",
    variants: [
      { value: "diecut", label: "Die-cut" },
      { value: "kisscut", label: "Kiss-cut" },
    ],
    color: "#F4F4F6",
    swatches: ["#F4F4F6", "#E8D9C4", "#111114"],
    print: { x: 250, y: 170, width: 500, height: 430 },
    sticker: true,
  },
  cap: {
    label: "Cap",
    variants: [
      { value: "curved", label: "Curved brim" },
      { value: "flat", label: "Flat brim" },
    ],
    color: "#111114",
    swatches: FABRIC,
    print: { x: 395, y: 345, width: 210, height: 190 },
  },
  tote: {
    label: "Tote bag",
    variants: [
      { value: "short", label: "Short handles" },
      { value: "long", label: "Long handles" },
    ],
    color: "#E8D9C4",
    swatches: ["#E8D9C4", "#111114", "#F4F4F6", "#1F3A5F", "#3B4A35"],
    print: { x: 315, y: 470, width: 370, height: 330 },
  },
};

export const LOGO_STYLES = [
  { value: "mark", label: "The rings" },
  { value: "tile", label: "The app icon (rings on the black tile)" },
] as const;

export const LOGO_COLOR_MODES = [
  { value: "studio", label: "As in the Logo Studio" },
  { value: "one", label: "One colour" },
] as const;

/** A design's settings, as stored (MerchDesign) and as the mockup draws them. */
export type MerchDesignSettings = {
  product: string;
  variant: string;
  color: string;
  logoStyle: string;
  logoColors: string;
  logoColor: string;
  /** Share of the print area's width, 10–100. */
  logoSize: number;
  /** Nudges from the print area's centre, -50–50 (% of its width / height). */
  logoX: number;
  logoY: number;
  background: string;
};

export const isMerchProduct = (value: string): value is MerchProduct => (MERCH_PRODUCTS as readonly string[]).includes(value);

/** Where the logo goes: its square box on the 1000 × 1000 canvas, kept inside the print area. */
export function logoBox(product: MerchProduct, design: Pick<MerchDesignSettings, "logoSize" | "logoX" | "logoY">): { x: number; y: number; size: number } {
  const area = MERCH[product].print;
  const size = Math.round((area.width * Math.min(100, Math.max(10, design.logoSize))) / 100);
  const clampedSize = Math.min(size, area.height);
  const cx = area.x + area.width / 2 + (area.width * Math.min(50, Math.max(-50, design.logoX))) / 100;
  const cy = area.y + area.height / 2 + (area.height * Math.min(50, Math.max(-50, design.logoY))) / 100;
  const x = Math.min(area.x + area.width - clampedSize, Math.max(area.x, cx - clampedSize / 2));
  const y = Math.min(area.y + area.height - clampedSize, Math.max(area.y, cy - clampedSize / 2));
  return { x: Math.round(x), y: Math.round(y), size: clampedSize };
}

/** A file name for downloads: "horyezon-tee-crew.png". */
export function merchFileName(name: string, extension: "png" | "svg"): string {
  const slug = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 60);
  return `${slug || "merch"}.${extension}`;
}
