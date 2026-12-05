/**
 * POST /api/museum-live/report — a visitor reports a line in the Museum Room's
 * chat.
 *
 * Ported from kalamari.arts (app/api/museum-live/report/route.ts). Public, but
 * the line must carry the live server's signature (lib/museum/live/token.ts),
 * so a report can only quote what was really said, under the name it was said
 * with. Where it lands is this site's own (owner, 12/05/26): a message in
 * Admin → Messages, topic "Museum chat report · <reason>", with the email
 * alert when that's set up (lib/museum/live/reports.ts). The same line
 * reported twice stays one message. Chat itself is never stored.
 */
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { requireDb } from "@/lib/db";
import { sendOwnerAlert } from "@/lib/email";
import { BadRequestError, apiError, clientIp, hashIp, isSameOrigin, jsonError } from "@/lib/http";
import { REPORT_TOPIC, isReportReason, reportLineTag, reportMessage } from "@/lib/museum/live/reports";
import { liveServer } from "@/lib/museum/live/server";
import { verifyChatLine } from "@/lib/museum/live/token";
import { rateLimit, tooManyRequests } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** A line older than this can't be reported (the live server only keeps the last 30 anyway). */
const MAX_AGE_MS = 6 * 60 * 60 * 1000;

const text = (value: unknown) => (typeof value === "string" ? value : "");

export async function POST(request: Request) {
  try {
    if (!isSameOrigin(request)) return jsonError(403, "Reports can only be sent from this site.");
    const ipHash = hashIp(clientIp(request));
    const limit = rateLimit(`museum-live-report:${ipHash}`, 10, 10 * 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfterSec);

    const server = liveServer();
    if (!server) return jsonError(404, "Multiplayer isn't set up.");

    let body: { line?: Record<string, unknown>; reason?: unknown; room?: unknown };
    try {
      body = await request.json();
    } catch {
      throw new BadRequestError("The request body must be JSON.");
    }
    const raw = body?.line && typeof body.line === "object" ? body.line : {};
    const line = { mid: text(raw.mid), id: text(raw.id), name: text(raw.name), text: text(raw.text), at: typeof raw.at === "number" ? raw.at : 0, sig: text(raw.sig) };
    if (!line.mid || !line.id || line.text.length > 200 || line.name.length > 40 || !(await verifyChatLine(line, server.secret))) {
      return jsonError(400, "That line can't be reported.");
    }
    if (Date.now() - line.at > MAX_AGE_MS) return jsonError(400, "That line is too old to report.");
    const reason = isReportReason(body.reason) ? body.reason : "other";
    const room = typeof body.room === "string" ? body.room.slice(0, 80) : null;

    const db = requireDb();
    // Someone else already reported this very line: one message is enough.
    const already = await db.message.findFirst({
      where: { topic: { startsWith: REPORT_TOPIC }, body: { contains: reportLineTag(line.mid) }, deletedAt: null },
      select: { id: true },
    });
    if (already) return Response.json({ ok: true });

    const report = reportMessage(line, reason, room);
    const message = await db.message.create({ data: { ...report, ipHash, userAgent: request.headers.get("user-agent")?.slice(0, 300) ?? null } });
    revalidateTag(CACHE_TAGS.messages);
    await sendOwnerAlert({ subject: `${REPORT_TOPIC}: ${line.name}`, text: `${report.body}\n\n— Admin → Messages (${message.id})` });
    return Response.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
