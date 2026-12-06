/**
 * lib/site-nav.ts — the site's navigation, in one list.
 *
 * The header, the mobile menu, the footer, the command palette and the
 * sitemap all read from here. An item tied to a feature (`feature: "museum"`)
 * disappears everywhere when that feature is switched off in Admin → Settings.
 */
import type { SiteSettings } from "@/lib/content/site";

export type FeatureKey = keyof SiteSettings["features"];

export type NavItem = { href: string; label: string; feature?: FeatureKey; description?: string };

/** The header's links. */
export const PRIMARY_NAV: NavItem[] = [
  { href: "/work", label: "Work", description: "Every product, with case studies" },
  { href: "/museum", label: "Museum", feature: "museum", description: "Walk the room, open a product's door" },
  { href: "/play", label: "Arcade", feature: "arcade", description: "Eight games about the craft" },
  { href: "/log", label: "Ship log", description: "Every release, across the products" },
  { href: "/about", label: "About", description: "Bio, experience and stack" },
];

/** Everything public, for the footer, the command palette and the sitemap. */
export const ALL_PAGES: NavItem[] = [
  { href: "/", label: "Home" },
  ...PRIMARY_NAV,
  { href: "/gear", label: "Gear", feature: "gear", description: "The setup I build with" },
  { href: "/merch", label: "Merch", feature: "merch", description: "The ring on shirts, mugs and stickers" },
  { href: "/status", label: "Status", feature: "status", description: "Is everything up?" },
  { href: "/contact", label: "Contact", description: "Start a conversation" },
];

/** Horyezon Indie Solutions Inc.'s Facebook page (the same link as kalamari.arts' footer): the footer's and the maintenance page's © line. */
export const HORYEZON_FACEBOOK = "https://www.facebook.com/horyezon.dev/";

/** The items whose feature is on (or that need none). */
export function visibleNav(items: NavItem[], features: SiteSettings["features"]): NavItem[] {
  return items.filter((item) => !item.feature || features[item.feature]);
}

/** True when `pathname` is `href` or a page under it ("/work/kstudio" is in "/work"). */
export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
