/**
 * POST /api/admin/multiplayer/moderate — Admin → Multiplayer's buttons (and
 * a report's "Remove this visitor" in Messages), carried out by the live
 * server at once:
 *
 *   { action: "kick", id }   one visitor out for 30 minutes, their lines gone
 *   { action: "kickAll" }    everyone disconnected (they may rejoin)
 *   { action: "clearChat" }  every visitor's chat emptied
 *   { action: "clearBans" }  removed visitors may come back now
 *
 * Ported from kalamari.arts (app/api/museum-live/moderate/route.ts), without
 * its Activity Log line (this site has none).
 */
import { requireAdmin } from "@/lib/auth/require-admin";
import { BadRequestError, apiError, jsonError } from "@/lib/http";
import { VISITOR_ID } from "@/lib/museum/live/reports";
import { WorkerError, callWorker } from "@/lib/museum/live/server";

export const dynamic = "force-dynamic";

const ACTIONS = ["kick", "kickAll", "clearChat", "clearBans"] as const;
type Action = (typeof ACTIONS)[number];

export async function POST(request: Request) {
  try {
    const denied = await requireAdmin(request);
    if (denied) return denied;
    const body = (await request.json().catch(() => {
      throw new BadRequestError("The request body must be JSON.");
    })) as { action?: unknown; id?: unknown };

    const action = body?.action as Action;
    if (!ACTIONS.includes(action)) throw new BadRequestError("Unknown action.");
    const id = typeof body.id === "string" ? body.id.slice(0, 32) : "";
    if (action === "kick" && !VISITOR_ID.test(id)) throw new BadRequestError("Which visitor?");

    try {
      const result = await callWorker<{ ok: boolean; found?: boolean }>({ action, ...(action === "kick" ? { id } : {}) });
      return Response.json({ ok: true, found: result.found ?? null });
    } catch (error) {
      return jsonError(502, error instanceof WorkerError ? error.message : "The live server didn't answer.");
    }
  } catch (error) {
    return apiError(error);
  }
}
