/**
 * lib/maintenance.ts — horyezon.dev's own maintenance mode (Admin →
 * Maintenance, v1.4): the whole public site offline behind one page, or only
 * some of its pages.
 *
 * Ported from kalamari.arts (lib/maintenance.ts, v6.96), which shares this
 * shape with scriptovernovel.music and KStudio: a whole-site switch, a switch
 * per page, and a message. Here it's the `maintenance` section of the site
 * settings rather than columns on a profile row, and the page that stands in
 * is this site's own (components/site/MaintenancePage.tsx), with the
 * Horyezon ring turning by itself and glowing (Admin → Logo → Maintenance
 * page; the owner, 12/05/26).
 *
 * The public layout (app/(site)/layout.tsx) checks it; the admin and the API
 * live outside that layout, so the owner can always get back in to switch it
 * off.
 *
 * Plain data and pure functions, so the browser (the admin's form, the gate)
 * can import it.
 */

export type MaintenanceSettings = {
  /** The whole public site shows the maintenance page. */
  enabled: boolean;
  /** What visitors read; blank uses DEFAULT_MAINTENANCE_MESSAGE. */
  message: string;
  /** Keys of the pages offline while the rest of the site stays up (MAINTENANCE_PAGES). */
  pages: string[];
};

export const DEFAULT_MAINTENANCE_SETTINGS: MaintenanceSettings = { enabled: false, message: "", pages: [] };

export const DEFAULT_MAINTENANCE_MESSAGE = "I'm making a few improvements behind the scenes. Please check back shortly.";

export const MAX_MAINTENANCE_MESSAGE_LENGTH = 400;

export type MaintenancePageDef = {
  /** What the settings store. Never rename one: a saved list would lose it. */
  key: string;
  label: string;
  /** The line under the label in the admin's list: where the page is. */
  hint: string;
  /** Addresses this switch covers, each with everything under it. "/" covers only the home page. */
  paths: string[];
};

/** The pages the admin can take offline one by one, in the site's own order (lib/site-nav.ts → ALL_PAGES). */
export const MAINTENANCE_PAGES: readonly MaintenancePageDef[] = [
  { key: "home", label: "Home", hint: "/", paths: ["/"] },
  { key: "work", label: "Work", hint: "/work and each case study", paths: ["/work"] },
  { key: "museum", label: "Museum Room", hint: "/museum", paths: ["/museum"] },
  { key: "arcade", label: "Arcade", hint: "/play and each game", paths: ["/play"] },
  { key: "log", label: "Ship log", hint: "/log", paths: ["/log"] },
  { key: "about", label: "About", hint: "/about", paths: ["/about"] },
  { key: "gear", label: "Gear", hint: "/gear", paths: ["/gear"] },
  { key: "merch", label: "Merch", hint: "/merch", paths: ["/merch"] },
  { key: "status", label: "Status", hint: "/status", paths: ["/status"] },
  { key: "contact", label: "Contact", hint: "/contact", paths: ["/contact"] },
];

/** Trims and caps the message before it's stored or shown. */
export function sanitizeMaintenanceMessage(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, MAX_MAINTENANCE_MESSAGE_LENGTH) : "";
}

/** Known keys only, once each, in the list's order. Anything else is dropped. */
export function sanitizeMaintenancePages(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return MAINTENANCE_PAGES.map((page) => page.key).filter((key) => value.includes(key));
}

/**
 * The page an address belongs to: the entry whose path is the longest match,
 * so a page listed inside another keeps its own switch. Null for anything no
 * switch covers.
 */
export function maintenancePageFor(pathname: string, pages: readonly MaintenancePageDef[] = MAINTENANCE_PAGES): MaintenancePageDef | null {
  let best: { page: MaintenancePageDef; length: number } | null = null;
  for (const page of pages) {
    for (const path of page.paths) {
      const hit = path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`);
      if (hit && (!best || path.length > best.length)) best = { page, length: path.length };
    }
  }
  return best?.page ?? null;
}

/**
 * Whether the Entrance (the home page's splash or foyer) may open: not while
 * the whole site or the home page is offline, where it would only lead to the
 * maintenance page. The root layout skips its <head> script then too, which
 * would otherwise lock the page's scrolling for an Entrance that isn't there.
 */
export function entranceAllowed(settings: Pick<MaintenanceSettings, "enabled" | "pages">): boolean {
  return !settings.enabled && !settings.pages.includes("home");
}

/** "Merch", "Merch and Status", "Gear, Merch and Status": the admin's summary of what's offline. */
export function listPageLabels(keys: readonly string[]): string {
  const labels = keys.map((key) => MAINTENANCE_PAGES.find((page) => page.key === key)?.label ?? key);
  return labels.length <= 1 ? (labels[0] ?? "") : `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;
}
