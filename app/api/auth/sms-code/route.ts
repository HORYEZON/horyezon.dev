/**
 * app/api/auth/sms-code/route.ts — POST { email, password } (v1.12,
 * kalamari.arts' Docs/Admin_SignInMethods_121226.md §6): the second step's
 * "Text a code". Texts a 6-digit code through Semaphore to the admin's
 * confirmed number; auth.ts checks it (lib/second-layer.ts).
 *
 * Asked like the emailed code (lib/auth/second-step-requester.ts: the email
 * and password again), and only while "Text a code" is the second layer or one
 * of its other ways. Each text costs, so on top of the emailed code's limits
 * (one a minute, five an hour) there's a daily cap (SMS_DAILY_LIMIT), and a
 * per-visitor limit in front.
 */
import { apiError, clientIp, hashIp, jsonError } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { secondStepRequester } from "@/lib/auth/second-step-requester";
import { acceptedMethods } from "@/lib/sign-in-policy";
import { isSmsConfigured } from "@/lib/sms";
import { textLoginCode } from "@/lib/sms-codes";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const speed = rateLimit(`sms-code:${hashIp(clientIp(request))}`, 10, 15 * 60_000);
    if (!speed.ok) return jsonError(429, "Too many requests. Try again in a few minutes.", { retryAfterSec: speed.retryAfterSec });

    const { email, row, section } = await secondStepRequester(request, await request.json().catch(() => null));
    // sectionFor only lists SMS among the other ways once the number is
    // confirmed and texts are set up; as the layer it stays (fails closed).
    if (!acceptedMethods(section).has("sms")) return jsonError(400, "A texted code isn't switched on for this sign-in.");
    if (!isSmsConfigured()) return jsonError(503, "Text messages aren't set up yet. Try another way.");
    if (!row?.phone || !row.phoneVerifiedAt) return jsonError(400, "There's no confirmed phone number. Try another way.");

    const sent = await textLoginCode(email, row.phone, "sms", clientIp(request));
    if (!sent.ok) return jsonError(sent.status, sent.error, sent.retryAfterSec ? { retryAfterSec: sent.retryAfterSec } : undefined);
    return Response.json({ ok: true, sentTo: sent.sentTo, expiresInMinutes: sent.expiresInMinutes });
  } catch (error) {
    return apiError(error);
  }
}
