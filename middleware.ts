/**
 * middleware.ts — keeps /admin behind sign-in.
 *
 * With AUTH_SECRET set, NextAuth's `authorized` callback (auth.config.ts)
 * decides. Without it, nobody can be signed in, so every admin page goes to
 * /admin/login, which explains how to set the admin up. NextAuth isn't even
 * called then: it would refuse to run without a secret and turn every admin
 * page into a 500.
 *
 * API routes aren't matched here: each /api/admin route checks for itself
 * (lib/auth/require-admin.ts), because they also accept an API key.
 */
import NextAuth from "next-auth";
import { NextResponse, type NextRequest } from "next/server";
import { authConfig } from "./auth.config";

const { auth } = NextAuth(authConfig);

function withoutSecret(request: NextRequest) {
  if (request.nextUrl.pathname === "/admin/login") return NextResponse.next();
  return NextResponse.redirect(new URL("/admin/login", request.url));
}

export default process.env.AUTH_SECRET ? auth : withoutSecret;

export const config = {
  matcher: ["/admin/:path*"],
};
