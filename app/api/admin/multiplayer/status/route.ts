/**
 * GET /api/admin/multiplayer/status — Admin → Multiplayer's "Right now": who
 * is in the Museum Room (name, since when), the last chat lines, and how many
 * visitors are removed. Read from the live server.
 *
 * Ported from kalamari.arts (app/api/museum-live/status/route.ts). If the
 * server holds older settings than the site (a save made while it was
 * unreachable, or a fresh deploy of the Worker), they're pushed again here.
 */
import { requireAdmin } from "@/lib/auth/require-admin";
import { apiError } from "@/lib/http";
import { WorkerError, callWorker, getLiveConfig, liveServer, pushLiveConfig } from "@/lib/museum/live/server";

export const dynamic = "force-dynamic";

/** What the Worker's "status" answers (MultiplayerAdmin reads the same shape). */
interface WorkerStatus {
  ok: boolean;
  version: number;
  enabled: boolean;
  count: number;
  visitors: Array<{ id: string; name: string; room: number; roomName?: string; since: number; tag: string }>;
  chat: Array<{ mid: string; id: string; name: string; text: string; at: number }>;
  kicked: number;
}

export async function GET(request: Request) {
  try {
    const denied = await requireAdmin(request);
    if (denied) return denied;
    if (!liveServer()) return Response.json({ serverReady: false, reachable: false, status: null });

    const config = await getLiveConfig();
    try {
      let status = await callWorker<WorkerStatus>({ action: "status" });
      let resynced = false;
      if (config.version > 0 && status.version !== config.version) {
        const pushed = await pushLiveConfig(config);
        if (pushed.ok) {
          resynced = true;
          status = await callWorker<WorkerStatus>({ action: "status" });
        }
      }
      return Response.json({ serverReady: true, reachable: true, resynced, status });
    } catch (error) {
      return Response.json({
        serverReady: true,
        reachable: false,
        error: error instanceof WorkerError ? error.message : "The live server didn't answer.",
        status: null,
      });
    }
  } catch (error) {
    return apiError(error);
  }
}
