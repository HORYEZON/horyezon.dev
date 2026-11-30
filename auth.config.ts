/**
 * auth.config.ts — the part of the auth setup that runs in middleware.
 *
 * Middleware runs on the edge, so this file must stay free of Node-only code
 * (no Prisma, no node:crypto). The sign-in logic itself lives in auth.ts.
 * Pattern ported from kalamari.arts.
 *
 * It reads AUTH_SECRET directly rather than through lib/env.ts, because that
 * module is server-only and middleware is a different bundle. This is the one
 * documented exception to "only lib/env.ts reads process.env".
 */
import type { NextAuthConfig } from "next-auth";

export const authConfig = {
  trustHost: true,
  secret: process.env.AUTH_SECRET,
  pages: { signIn: "/admin/login" },
  // A signed cookie holds the session (no session table). One week, then sign in again.
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  callbacks: {
    /** Middleware's gate for /admin/*: signed in, or on its way to sign in. */
    authorized({ auth, request: { nextUrl } }) {
      const signedIn = Boolean(auth?.user);
      if (nextUrl.pathname === "/admin/login") {
        return signedIn ? Response.redirect(new URL("/admin", nextUrl)) : true;
      }
      // false → NextAuth redirects to /admin/login?callbackUrl=…
      return signedIn;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
