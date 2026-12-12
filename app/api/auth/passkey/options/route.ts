/**
 * app/api/auth/passkey/options/route.ts — POST (v1.12, kalamari.arts'
 * Docs/Admin_SignInMethods_121226.md §5): the options for the device's Face ID
 * / fingerprint prompt at sign-in, with the 5-minute challenge cookie. Never a
 * session: auth.ts checks the device's answer.
 *
 * - { mode: "one-tap" }: "Sign in with Face ID / fingerprint" on the login
 *   page. The device offers its passkey for this site. Only while one-tap is
 *   switched on in Admin → Security → Ways to sign in.
 * - { email, password }: the second step, after the password (checked again,
 *   lib/auth/second-step-requester.ts). Only while Fingerprint / Face ID is
 *   the second layer or one of its other ways, so this can't list the admin's
 *   devices without its password.
 */
import { NextResponse } from "next/server";
import { apiError, clientIp, hashIp, jsonError } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { secondStepRequester } from "@/lib/auth/second-step-requester";
import { acceptedMethods } from "@/lib/sign-in-policy";
import { authenticationOptions, challengeCookie, oneTapAvailable, relyingParty } from "@/lib/passkeys";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const speed = rateLimit(`passkey-options:${hashIp(clientIp(request))}`, 30, 15 * 60_000);
    if (!speed.ok) return jsonError(429, "Too many requests. Try again in a few minutes.", { retryAfterSec: speed.retryAfterSec });
    const rp = relyingParty(request.headers);
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;

    let purpose: "one-tap" | "layer" = "one-tap";
    if (body?.mode === "one-tap") {
      if (!(await oneTapAvailable(rp))) return jsonError(400, "Face ID / fingerprint sign-in isn't switched on.");
    } else {
      const { section } = await secondStepRequester(request, body);
      if (!acceptedMethods(section).has("passkey")) return jsonError(400, "Face ID / fingerprint isn't switched on for this sign-in.");
      purpose = "layer";
    }

    const options = await authenticationOptions(rp, purpose);
    if (purpose === "layer" && !options.allowCredentials?.length) {
      return jsonError(400, "No Face ID / fingerprint device was added on this address of the site. Try another way.");
    }
    const response = NextResponse.json({ options });
    const cookie = challengeCookie({ c: options.challenge, p: purpose }, rp);
    response.cookies.set(cookie.name, cookie.value, cookie.options);
    return response;
  } catch (error) {
    return apiError(error);
  }
}
