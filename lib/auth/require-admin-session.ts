/**
 * lib/auth/require-admin-session.ts — the guard for Admin → Security's own
 * routes (v1.10, kalamari.arts' Docs/Admin_LoginSecurity_120626.md).
 *
 * Stricter than requireAdmin(): only the signed-in owner's session, never the
 * x-api-key a script or CI uses. A leaked API key can edit content; it must
 * never be able to turn two-factor off or set a PIN — that would hand someone
 * a way in. Writes must also come from this site (the CSRF guard).
 */
import "server-only";
import { auth } from "@/auth";
import { features } from "@/lib/env";
import { isSameOrigin, jsonError } from "@/lib/http";

export async function requireAdminSession(request: Request): Promise<Response | null> {
  if (request.headers.get("x-api-key")) return jsonError(403, "Security settings can only be changed from a signed-in session.");
  if (!features.admin) return jsonError(401, "Admin sign-in isn't set up yet. See /admin/login.");
  const session = await auth();
  if (!session?.user) return jsonError(401, "Sign in at /admin/login first.");
  const isWrite = !["GET", "HEAD", "OPTIONS"].includes(request.method);
  if (isWrite && !isSameOrigin(request)) return jsonError(403, "Admin changes can only be made from this site.");
  return null;
}
