/**
 * POST /api/contact — a message from the contact form.
 *
 * Order of checks: same origin → rate limit → validation → spam signals →
 * save → optional email alert. Documented in lib/openapi.ts.
 *
 * Spam signals (honeypot filled, sent too fast) get a normal "ok" back
 * without anything being saved, so a bot learns nothing from the response.
 */
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { MIN_FILL_MS, contactSchema } from "@/lib/contact";
import { requireDb } from "@/lib/db";
import { sendOwnerAlert } from "@/lib/email";
import { apiError, clientIp, hashIp, isSameOrigin, jsonError, readJson } from "@/lib/http";
import { rateLimit, tooManyRequests } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    if (!isSameOrigin(request)) return jsonError(403, "Messages can only be sent from this site.");

    const ipHash = hashIp(clientIp(request));
    // 5 messages per 10 minutes per visitor is plenty for a person.
    const limit = rateLimit(`contact:${ipHash}`, 5, 10 * 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfterSec);

    const input = await readJson(request, contactSchema);

    const isBot = input.website !== "" || Date.now() - input.startedAt < MIN_FILL_MS;
    if (isBot) return Response.json({ ok: true });

    const db = requireDb();
    const message = await db.message.create({
      data: {
        name: input.name,
        email: input.email,
        company: input.company || null,
        topic: input.topic ?? null,
        budget: input.budget ?? null,
        body: input.message,
        ipHash,
        userAgent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
      },
    });
    revalidateTag(CACHE_TAGS.messages);

    await sendOwnerAlert({
      subject: `New message from ${input.name}${input.topic ? ` — ${input.topic}` : ""}`,
      replyTo: input.email,
      text: [
        `${input.name} <${input.email}>${input.company ? ` · ${input.company}` : ""}`,
        input.topic ? `Topic: ${input.topic}` : null,
        input.budget ? `Budget: ${input.budget}` : null,
        "",
        input.message,
        "",
        `— Admin → Messages (${message.id})`,
      ]
        .filter((line) => line !== null)
        .join("\n"),
    });

    return Response.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
