/**
 * lib/auth/second-step-requester.ts — who's asking for something on the
 * second step of signing in (v1.12, kalamari.arts'
 * Docs/Admin_SignInMethods_121226.md): an emailed code (/api/auth/email-code),
 * a texted one (/api/auth/sms-code) or a Face ID / fingerprint prompt
 * (/api/auth/passkey/options).
 *
 * The email and password come along again and are checked again, so no one
 * without them can make the site mail or text the admin, or list its devices.
 * Wrong passwords count against the sign-in's own 5 per 15 minutes. Never
 * makes a session. (kalamari.arts also takes a pending Google / Facebook
 * session here; this admin has no such sign-in.)
 */
import { z } from "zod";
import type { AdminSecurity } from "@prisma/client";
import { verifyPassword } from "@/lib/auth/password";
import { env, features } from "@/lib/env";
import { clientIp, hashIp, HttpError } from "@/lib/http";
import { rateLimit, rateLimitReached } from "@/lib/rate-limit";
import { readAdminSecurity } from "@/lib/security/admin-security";
import { passkeyCount, sectionFor } from "@/lib/sign-in-policy-server";
import type { SectionInUse } from "@/lib/sign-in-policy";

const bodySchema = z.object({ email: z.string().trim().min(1), password: z.string().min(1) });

export interface SecondStepRequester {
  email: string;
  row: AdminSecurity | null;
  section: SectionInUse;
}

/** The admin, proven by the email and password in `body`, and what its login asks for. Throws an HttpError otherwise. */
export async function secondStepRequester(request: Request, body: unknown): Promise<SecondStepRequester> {
  if (!features.admin || !env.auth.adminPasswordHash || !features.database) throw new HttpError(400, "That isn't available here.");
  const visitor = hashIp(clientIp(request));
  if (rateLimitReached(`login:${visitor}`, 5)) throw new HttpError(429, "Too many attempts. Wait 15 minutes, then try again.");

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) throw new HttpError(400, "That email and password don't match.");
  const email = parsed.data.email.toLowerCase();
  const passwordOk = await verifyPassword(parsed.data.password, env.auth.adminPasswordHash);
  if (email !== env.auth.adminEmail || !passwordOk) {
    rateLimit(`login:${visitor}`, 5, 15 * 60_000);
    throw new HttpError(401, "That email and password don't match.");
  }
  const row = await readAdminSecurity();
  return { email, row, section: sectionFor(row, row ? await passkeyCount() : 0) };
}
