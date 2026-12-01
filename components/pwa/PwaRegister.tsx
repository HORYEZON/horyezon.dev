/**
 * components/pwa/PwaRegister.tsx — the service worker (public/sw.js) that
 * makes the site an installable app whose pages open offline once seen.
 * Ported from kalamari.arts.
 *
 * Mounted by the public layout while Settings → Features → Install the app
 * is on. It registers after the page has loaded, so it never competes with
 * the first paint, and only in production, so `next dev` never serves a
 * cached page. It also starts watching for the browser's install offer,
 * behind the footer's "Install the app" (lib/pwa-install.ts).
 */
"use client";

import { useEffect } from "react";
import { startInstallWatch } from "@/lib/pwa-install";

export function PwaRegister() {
  useEffect(() => {
    startInstallWatch();
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    // updateViaCache "none": the browser checks sw.js itself on every visit,
    // so a deploy's new worker is picked up straight away.
    const register = () => navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    if (document.readyState === "complete") {
      register();
      return;
    }
    window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);
  return null;
}
