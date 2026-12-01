/**
 * content/merch.ts — the built-in merch designs (Admin → Merch, /merch).
 *
 * Four to start with, each the Logo Studio's ring on a product: what /merch
 * shows before the database exists, and what `yarn db:seed` loads. Change,
 * add or delete them in Admin → Merch.
 */
import type { MerchDesign } from "@/lib/content/types";

const design = (id: string, sortOrder: number, values: Omit<MerchDesign, "id" | "sortOrder" | "published">): MerchDesign => ({ id: `merch-${id}`, sortOrder, published: true, ...values });

export const builtInMerch: MerchDesign[] = [
  design("tee", 1, {
    name: "Ring tee",
    product: "tee",
    variant: "crew",
    color: "#111114",
    logoStyle: "mark",
    logoColors: "studio",
    logoColor: "#FFFFFF",
    logoSize: 62,
    logoX: 0,
    logoY: -8,
    background: "#1A1A1F",
    description: "Black crew neck, the ring in its own two colours.",
  }),
  design("mug", 2, {
    name: "Morning build mug",
    product: "mug",
    variant: "glossy",
    color: "#F4F4F6",
    logoStyle: "tile",
    logoColors: "studio",
    logoColor: "#111114",
    logoSize: 60,
    logoX: 0,
    logoY: 0,
    background: "#7AD6FA",
    description: "White glossy mug with the app icon.",
  }),
  design("laptop", 3, {
    name: "Lid sticker",
    product: "laptop",
    variant: "glossy",
    color: "#9EA1A8",
    logoStyle: "tile",
    logoColors: "studio",
    logoColor: "#111114",
    logoSize: 34,
    logoX: 0,
    logoY: 0,
    background: "#F4F4F6",
    description: "A die-cut glossy sticker for the laptop lid.",
  }),
  design("tumbler", 4, {
    name: "Desk tumbler",
    product: "tumbler",
    variant: "matte",
    color: "#2E2E36",
    logoStyle: "mark",
    logoColors: "studio",
    logoColor: "#FFFFFF",
    logoSize: 80,
    logoX: 0,
    logoY: 0,
    background: "#E8D9C4",
    description: "Powder-coated, the ring in white and sky.",
  }),
];
