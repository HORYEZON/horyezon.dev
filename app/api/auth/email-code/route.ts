/**
 * app/api/auth/email-code/route.ts — POST { email, password } (v1.10,
 * kalamari.arts' Docs/Admin_LoginSecurity_120626.md §3.4): the login form's
 * "Email a code". Mails a 6-digit code for the second step; auth.ts checks it.
 *
 * The password comes along again and is checked again
 * (lib/auth/second-step-requester.ts), so no one without it can make the site
 * mail the admin. Since v1.12 only while "Email a code" is the second layer or
 * one of its other ways (Admin → Security → Ways to sign in). Sending is
 * limited to one a minute and five an hour (lib/login-codes.ts, counted from
 * the rows).
 */
import { apiError, clientIp, jsonError } from "@/lib/http";
import { isMailConfigured } from "@/lib/mail";
import { issueLoginCode, LOGIN_CODE_TTL_MINUTES, maskEmail } from "@/lib/login-codes";
import { secondStepRequester } from "@/lib/auth/second-step-requester";
import { acceptedMethods } from "@/lib/sign-in-policy";
import { sendLoginCodeEmail } from "@/lib/security/notify";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { email, section } = await secondStepRequester(request, await request.json().catch(() => null));
    if (!acceptedMethods(section).has("email")) return jsonError(400, "An emailed code isn't switched on for this sign-in.");
    if (!isMailConfigured()) return jsonError(503, "Email isn't set up on this site, so a code can't be sent.");

    const issued = await issueLoginCode({ id: null, email }, "email", clientIp(request));
    if (!issued.ok) {
      return issued.reason === "too-soon"
        ? jsonError(429, `A code was just sent. You can ask for another in ${issued.retryAfterSec} s.`, { retryAfterSec: issued.retryAfterSec })
        : jsonError(429, "Five codes were sent in the last hour. Try another way, or try again later.");
    }
    if (!(await sendLoginCodeEmail(email, issued.code, LOGIN_CODE_TTL_MINUTES))) {
      return jsonError(502, "The email couldn't be sent. Try again in a moment.");
    }
    return Response.json({ ok: true, sentTo: maskEmail(email), expiresInMinutes: LOGIN_CODE_TTL_MINUTES });
  } catch (error) {
    return apiError(error);
  }
}
