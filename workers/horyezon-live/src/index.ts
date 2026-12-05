/**
 * workers/horyezon-live/src/index.ts — the live server's front door.
 *
 * Ported from kalamari.arts (workers/museum-live/src/index.ts) unchanged but
 * for its comments. It checks who is asking, then hands the request to the
 * room's Durable Object (museum.ts), which holds the sockets.
 *
 *   GET  /health                           → "ok"
 *   GET  /ws/horyezon/museum?t=<token>     → a visitor's WebSocket
 *   POST /admin/horyezon/museum            → the site's admin calls, signed
 *
 * The site's secret is SECRET_HORYEZON, equal to horyezon.dev's
 * MUSEUM_LIVE_SECRET.
 */

import { verifyLiveRequest, verifyLiveToken } from "../../../lib/museum/live/token";
import { SITES, siteOrigins, siteSecret, type Env } from "./env";
import { MuseumLive } from "./museum";

export { MuseumLive };

const MUSEUM_NAME = /^[A-Za-z0-9_-]{1,64}$/;

function text(status: number, body: string): Response {
  return new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
}

/** A short, one-way tag for the visitor's network, so the Object can cap connections per network without holding an IP. */
async function networkTag(request: Request): Promise<string> {
  const ip = request.headers.get("CF-Connecting-IP") ?? "local";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`museum-live:${ip}`));
  return Array.from(new Uint8Array(digest).slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const parts = url.pathname.split("/").filter(Boolean);

    if (parts.length === 0 || parts[0] === "health") return text(200, "ok");

    const [kind, site, museum] = parts;
    if (parts.length !== 3 || (kind !== "ws" && kind !== "admin")) return text(404, "not found");
    if (!(SITES as readonly string[]).includes(site) || !MUSEUM_NAME.test(museum)) return text(404, "not found");
    const secret = siteSecret(env, site);
    if (!secret) return text(503, "this site isn't set up");

    const stub = env.MUSEUM.get(env.MUSEUM.idFromName(`${site}:${museum}`));

    if (kind === "ws") {
      if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return text(426, "expected a websocket");
      const origins = siteOrigins(env, site);
      const origin = (request.headers.get("Origin") ?? "").replace(/\/+$/, "");
      if (origins.length > 0 && !origins.includes(origin)) return text(403, "origin not allowed");
      const token = await verifyLiveToken(url.searchParams.get("t") ?? "", secret);
      if (!token || token.s !== site || token.m !== museum) return text(401, "bad token");
      const headers = new Headers(request.headers);
      headers.set("x-live-site", site);
      headers.set("x-live-museum", museum);
      headers.set("x-live-pid", token.pid);
      headers.set("x-live-net", await networkTag(request));
      return stub.fetch(new Request("https://museum/connect", { headers }));
    }

    if (request.method !== "POST") return text(405, "POST only");
    const body = await request.text();
    if (body.length > 64 * 1024) return text(413, "too large");
    if (!(await verifyLiveRequest(request.headers.get("x-live-sig"), body, secret))) return text(401, "bad signature");
    return stub.fetch(
      new Request("https://museum/admin", {
        method: "POST",
        body,
        headers: { "content-type": "application/json", "x-live-site": site, "x-live-museum": museum },
      })
    );
  },
} satisfies ExportedHandler<Env>;
