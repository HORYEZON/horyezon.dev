/**
 * components/site/MaintenanceGate.tsx — one page offline (Admin →
 * Maintenance → Pages, v1.4): the public layout wraps its pages in this
 * while some page is offline, and the page whose switch is on shows
 * `fallback` (MaintenancePanel) in its place.
 *
 * Ported from kalamari.arts (components/public/MaintenanceGate.tsx), the same
 * component as scriptovernovel.music's and KStudio's. A client component
 * because a layout isn't rendered again when a visitor follows a link to
 * another page under it, and usePathname() is; it's there during the server
 * render too, so the first paint is already the right one. Only mounted while
 * some page is offline, so a normal visit carries none of it.
 */
"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { maintenancePageFor } from "@/lib/maintenance";

export function MaintenanceGate({ offline, fallback, children }: { offline: string[]; fallback: ReactNode; children: ReactNode }) {
  const page = maintenancePageFor(usePathname() ?? "/");
  return <>{page && offline.includes(page.key) ? fallback : children}</>;
}
