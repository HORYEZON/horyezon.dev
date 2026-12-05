/**
 * /api/admin/multiplayer — Admin → Multiplayer's settings.
 *
 *   GET   → { config, serverReady }
 *   PATCH → save any of LiveConfig's fields, then push the whole config to
 *           the live server, which applies it at once: chat on/off reaches
 *           every visitor, a new word list filters the next line, and turning
 *           Multiplayer off closes every connection.
 *
 * Ported from kalamari.arts (app/api/museum-live/config/route.ts). The
 * settings are the `live` section of the site settings (saved with
 * patchSettings, so they're validated like every other section). A save made
 * while the live server can't be reached is still saved; GET
 * /api/admin/multiplayer/status pushes it again once the server answers.
 */
import { requireAdmin } from "@/lib/auth/require-admin";
import { BadRequestError, apiError } from "@/lib/http";
import { sanitizeLiveConfig } from "@/lib/museum/live/config";
import { getLiveConfig, liveServer, pushLiveConfig, saveLiveConfig } from "@/lib/museum/live/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const denied = await requireAdmin(request);
    if (denied) return denied;
    return Response.json({ config: await getLiveConfig(), serverReady: liveServer() !== null });
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const denied = await requireAdmin(request);
    if (denied) return denied;
    const body = await request.json().catch(() => {
      throw new BadRequestError("The request body must be JSON.");
    });
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new BadRequestError("Send the settings as an object.");

    const before = await getLiveConfig();
    // Word lists are cleaned (trimmed, de-duplicated, capped) and numbers kept in range before the strict save.
    const next = sanitizeLiveConfig({ ...(body as Record<string, unknown>), version: Date.now() }, before);
    const config = await saveLiveConfig(next);

    const pushed = liveServer() ? await pushLiveConfig(config) : { ok: false, error: "not-set-up" };
    return Response.json({ config, serverReady: liveServer() !== null, pushed: pushed.ok, pushError: pushed.ok ? null : pushed.error });
  } catch (error) {
    return apiError(error);
  }
}
