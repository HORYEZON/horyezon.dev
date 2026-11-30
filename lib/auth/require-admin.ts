/**
 * lib/auth/require-admin.ts — the guard at the top of every /api/admin route.
 *
 *   const denied = await requireAdmin(request);
 *   if (denied) return denied;
 *
 * Lets a request through when it carries either
 *   - the signed-in owner's session cookie (the admin UI), or
 *   - the `x-api-key` header matching API_SECRET_KEY (scripts, CI).
 * Cookie-authenticated writes must also come from this site (a CSRF guard on
 * top of the cookie's SameSite=Lax).
 */
import "server-only";
import { timingSafeEqual } from "node:crypto";
import { auth } from "@/auth";
import { env, features } from "@/lib/env";
import { isSameOrigin, jsonError } from "@/lib/http";

function sameSecret(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function requireAdmin(request: Request): Promise<Response | null> {
  const key = request.headers.get("x-api-key");
  if (key) {
    if (features.apiKey && env.apiSecretKey && sameSecret(key, env.apiSecretKey)) return null;
    return jsonError(401, "That API key isn't valid.");
  }

  if (!features.admin) {
    return jsonError(401, "Admin sign-in isn't set up yet. See /admin/login.");
  }
  const session = await auth();
  if (!session?.user) return jsonError(401, "Sign in at /admin/login first.");

  const isWrite = !["GET", "HEAD", "OPTIONS"].includes(request.method);
  if (isWrite && !isSameOrigin(request)) return jsonError(403, "Admin changes can only be made from this site.");
  return null;
}
