/**
 * POST /api/assistant — Ask Ryan answers one question, streamed as plain text.
 *
 * Body: { messages: [{ role, content }…], conversationId?, page? }.
 * 200 streams the answer (with `x-assistant-conversation` when the chat is
 * being kept). 503 { mode: "faq", reason } sends the widget back to its saved
 * answers: switched off, saved answers only, no AI key, today's cap reached,
 * or the provider failed before answering.
 *
 * Same-origin, and rate-limited per hashed IP: 10 per 10 minutes, 60 a day.
 * Ported from KStudio's /api/chatbot.
 */
import { assistantRequestSchema, startAnswer } from "@/lib/assistant/answer";
import { HttpError, apiError, clientIp, hashIp, isSameOrigin, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
// A streamed answer from a fast provider takes seconds; this is the ceiling.
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    if (!isSameOrigin(request)) throw new HttpError(403, "Ask from this site.");
    const ipHash = hashIp(clientIp(request));
    const burst = rateLimit(`assistant:${ipHash}`, 10, 10 * 60_000);
    if (!burst.ok) throw new HttpError(429, "That's a lot of questions at once. Try again in a few minutes, or pick a question below.", { retryAfter: burst.retryAfterSec });
    const daily = rateLimit(`assistant-day:${ipHash}`, 60, 24 * 60 * 60_000);
    if (!daily.ok) throw new HttpError(429, "That's all the typed questions for today. The questions below still have answers.", { retryAfter: daily.retryAfterSec });

    const body = await readJson(request, assistantRequestSchema);
    const { stream, conversationId } = await startAnswer(body, { signal: request.signal, ipHash });
    return new Response(stream, {
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
        // Proxies that buffer would hold the answer back until it's finished.
        "x-accel-buffering": "no",
        ...(conversationId ? { "x-assistant-conversation": conversationId } : {}),
      },
    });
  } catch (error) {
    return apiError(error);
  }
}
