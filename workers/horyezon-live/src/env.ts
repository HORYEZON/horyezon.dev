/**
 * workers/horyezon-live/src/env.ts — the Worker's bindings and its one site.
 *
 * Ported from kalamari.arts (workers/museum-live/src/env.ts), which serves
 * three sites; this copy serves only horyezon.dev (owner, 12/05/26: its own
 * Worker, so kalamari's stays untouched).
 */
import type { MuseumLive } from "./museum";

export interface Env {
  MUSEUM: DurableObjectNamespace<MuseumLive>;
  /** Equals horyezon.dev's MUSEUM_LIVE_SECRET (npx wrangler secret put SECRET_HORYEZON). */
  SECRET_HORYEZON?: string;
  /** Pages allowed to connect, comma-separated; empty = any page (the token is still required). */
  ORIGINS_HORYEZON?: string;
}

export const SITES = ["horyezon"] as const;

/** The site's secret, or null when it isn't set (or too short to trust). */
export function siteSecret(env: Env, site: string): string | null {
  const secret = site === "horyezon" ? env.SECRET_HORYEZON : undefined;
  return secret && secret.length >= 16 ? secret : null;
}

export function siteOrigins(env: Env, site: string): string[] {
  const raw = site === "horyezon" ? env.ORIGINS_HORYEZON : "";
  return (raw ?? "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}
