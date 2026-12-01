/**
 * content/gear.ts — Gear & workspace (built-in content).
 *
 * The MacBook is the one the owner named (12/01/26). The rest are drafts to
 * fill in at Admin → Gear: the exact model, a photo, why it's the one, and
 * where it was bought. /gear shows only what's published, and its link
 * appears once there's something to show.
 */
import type { GearItem } from "@/lib/content/types";

export const builtInGear: GearItem[] = [
  {
    id: "gear-macbook",
    name: "MacBook Pro (M5)",
    brand: "Apple",
    category: "Computer",
    photo: null,
    details: "The main machine: code, builds, containers, and the 3D scenes on this site.",
    specs: [],
    shopName: "",
    shopUrl: null,
    affiliate: false,
    published: true,
    sortOrder: 0,
  },
  {
    id: "gear-chair",
    name: "Ergonomic chair",
    brand: "",
    category: "Desk & chair",
    photo: null,
    details: "",
    specs: [],
    shopName: "",
    shopUrl: null,
    affiliate: false,
    published: false,
    sortOrder: 1,
  },
  {
    id: "gear-mouse",
    name: "Mouse",
    brand: "",
    category: "Input",
    photo: null,
    details: "",
    specs: [],
    shopName: "",
    shopUrl: null,
    affiliate: false,
    published: false,
    sortOrder: 2,
  },
];
