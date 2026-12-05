/**
 * lib/museum/live/server.ts — this site's side of Multiplayer: its settings,
 * a visitor's ticket to the live server, and the signed calls the admin makes
 * to it. Server-only.
 *
 * Ported from kalamari.arts (lib/museum/live/server.ts). Differences:
 *   - the settings are the `live` section of the site settings, read and
 *     saved like every other section (no table of their own);
 *   - the address and secret come from lib/env.ts (MUSEUM_LIVE_URL,
 *     MUSEUM_LIVE_SECRET), the only place that reads process.env.
 * Without both variables Multiplayer stays off for visitors, whatever the
 * admin saves, and Admin → Multiplayer says how to set it up.
 */
import "server-only";
import { patchSettings, readSettings } from "@/lib/admin/settings";
import { getSiteSettings } from "@/lib/content";
import { env, features } from "@/lib/env";
import { publicLiveConfig, type LiveConfig, type LivePublicConfig } from "./config";
import { ensurePlayerId } from "./player";
import { TOKEN_TTL_SECONDS, livePid, signLiveRequest, signLiveToken } from "./token";

/** This site's name on the Worker, and its one room. */
export const LIVE_SITE = "horyezon";
export const LIVE_ROOM = "museum";

const WORKER_TIMEOUT_MS = 6000;

interface LiveServer {
  url: string;
  secret: string;
}

/** The Worker's address and this site's secret, or null while either is missing. */
export function liveServer(): LiveServer | null {
  if (!features.live || !env.live.url || !env.live.secret) return null;
  return { url: env.live.url, secret: env.live.secret };
}

/** What the museum page hands the visitor's browser: switches only, never the word lists. */
export async function getPublicLiveConfig(): Promise<LivePublicConfig> {
  const settings = await getSiteSettings();
  return publicLiveConfig(settings.live, features.live);
}

/** The settings as stored (the admin and the token route read them fresh). */
export async function getLiveConfig(): Promise<LiveConfig> {
  return (await readSettings()).settings.live;
}

/** Saves the settings (validated like every settings section) and returns what was stored. */
export async function saveLiveConfig(config: LiveConfig): Promise<LiveConfig> {
  return (await patchSettings({ live: config })).live;
}

export class WorkerError extends Error {}

/** A signed admin call to the room's Durable Object. Throws WorkerError when it can't be reached or says no. */
export async function callWorker<T = Record<string, unknown>>(body: Record<string, unknown>): Promise<T> {
  const server = liveServer();
  if (!server) throw new WorkerError("The live server isn't set up (MUSEUM_LIVE_URL and MUSEUM_LIVE_SECRET).");
  const text = JSON.stringify(body);
  let response: Response;
  try {
    response = await fetch(`${server.url}/admin/${LIVE_SITE}/${LIVE_ROOM}`, {
      method: "POST",
      body: text,
      headers: { "content-type": "application/json", "x-live-sig": await signLiveRequest(text, server.secret) },
      cache: "no-store",
      signal: AbortSignal.timeout(WORKER_TIMEOUT_MS),
    });
  } catch {
    throw new WorkerError("The live server didn't answer.");
  }
  if (!response.ok) {
    throw new WorkerError(
      response.status === 401
        ? "The live server refused the secret: MUSEUM_LIVE_SECRET must match the Worker's SECRET_HORYEZON."
        : response.status === 503
          ? "The live server has no secret for this site yet (npx wrangler secret put SECRET_HORYEZON)."
          : `The live server answered ${response.status}.`
    );
  }
  return (await response.json()) as T;
}

/** Sends the settings to the Worker. `ok: false` (never a throw) when it couldn't. */
export async function pushLiveConfig(config: LiveConfig): Promise<{ ok: boolean; error?: string }> {
  try {
    await callWorker({ action: "config", config });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "The live server didn't answer." };
  }
}

/**
 * The WebSocket address a visitor connects to, with a fresh one-hour token in
 * it. Reads (or mints) the visitor's anonymous cookie, so only callable from a
 * Route Handler.
 */
export async function visitorSocketUrl(server: LiveServer): Promise<{ url: string; expiresAt: number }> {
  const playerId = await ensurePlayerId(server.secret);
  const exp = Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS;
  const token = await signLiveToken({ pid: await livePid(playerId, server.secret), s: LIVE_SITE, m: LIVE_ROOM, exp }, server.secret);
  const base = server.url.replace(/^http/, "ws");
  return { url: `${base}/ws/${LIVE_SITE}/${LIVE_ROOM}?t=${encodeURIComponent(token)}`, expiresAt: exp * 1000 };
}
