/**
 * lib/entrance.ts — whether a visitor meets the Entrance, decided before the
 * page paints.
 *
 * The root layout puts entranceBootstrap()'s little script in <head>. It
 * runs before anything is drawn, and when the Entrance is due it adds
 * `entrance-open` to <html>; CSS then shows the overlay (components/entrance)
 * from the very first frame, so the home page never flashes underneath.
 *
 * Due means: the home page (or any page with ?entrance, the admin's preview),
 * not a search engine's crawler, and not yet seen as often as Admin →
 * Entrance allows (once per session, every visit, or once per device).
 *
 * No imports: shouldShowEntrance is copied into the script as source text,
 * so it must stand on its own.
 */
import type { EntranceSettings } from "@/lib/content/site";

/** The storage key that remembers the Entrance was seen. */
export const ENTRANCE_KEY = "hz-entered";

export type EntranceCheck = { mode: string; path: string; search: string; userAgent: string; seen: boolean };

export function shouldShowEntrance(check: EntranceCheck): boolean {
  if (check.mode === "off") return false;
  if (/(^|[?&])entrance(=|&|$)/.test(check.search.replace(/^\?/, ""))) return true;
  if (check.path !== "/" || check.seen) return false;
  // Crawlers and link previews read the page itself.
  return !/bot|crawl|spider|slurp|facebookexternalhit|embedly|preview/i.test(check.userAgent);
}

/** The inline <head> script, or "" when the Entrance is off. */
export function entranceBootstrap(settings: Pick<EntranceSettings, "mode" | "frequency">): string {
  if (settings.mode === "off") return "";
  const frequency = JSON.stringify(settings.frequency);
  return (
    `(function(){try{var f=${frequency},k=${JSON.stringify(ENTRANCE_KEY)};` +
    `var seen=f==="session"?sessionStorage.getItem(k):f==="device"?localStorage.getItem(k):null;` +
    `if((${shouldShowEntrance.toString()})({mode:${JSON.stringify(settings.mode)},path:location.pathname,search:location.search,userAgent:navigator.userAgent,seen:!!seen}))` +
    `document.documentElement.classList.add("entrance-open")}catch(e){}})()`
  );
}

/** Remembers that this visitor has been through the Entrance (as often as allowed). */
export function rememberEntrance(frequency: EntranceSettings["frequency"]) {
  try {
    if (frequency === "session") sessionStorage.setItem(ENTRANCE_KEY, "1");
    if (frequency === "device") localStorage.setItem(ENTRANCE_KEY, "1");
  } catch {
    // Storage refused (private mode): it may show again next time, which is fine.
  }
}

export const ENTRANCE_EFFECTS: Record<EntranceSettings["effect"], string> = {
  pixels: "Pixels: it dissolves in squares",
  fade: "Fade",
  iris: "Iris: it closes into the centre",
  blinds: "Blinds: it folds away in strips",
  none: "None: straight in",
};
