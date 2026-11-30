/**
 * auth.ts — admin sign-in (NextAuth v5, Credentials, JWT sessions).
 *
 * There is one account: the owner's, defined entirely by environment
 * variables (ADMIN_EMAIL + ADMIN_PASSWORD_HASH, plus AUTH_SECRET to sign the
 * session cookie). No user table, so it works before Neon is set up.
 *
 * Exports used elsewhere:
 *   auth()            the current session, in server components and routes
 *   signIn / signOut  the login page's and the admin header's actions
 *   handlers          app/api/auth/[...nextauth]/route.ts
 */
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "./auth.config";
import { verifyPassword } from "@/lib/auth/password";
import { env, features } from "@/lib/env";
import { clientIp, hashIp } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

/** Shown on the login page as "too many attempts" rather than "wrong password". */
class TooManyAttempts extends CredentialsSignin {
  code = "too_many_attempts";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  logger: {
    // A wrong password isn't a server error: one short line instead of
    // Auth.js's "[auth][error]" stack trace. Real errors still log in full.
    error(error) {
      // `type`, not `name`: class names are minified in production builds.
      if ((error as { type?: string }).type === "CredentialsSignin") console.warn("[auth] failed admin sign-in");
      else console.error(error);
    },
  },
  providers: [
    Credentials({
      credentials: { email: { type: "email" }, password: { type: "password" } },
      async authorize(credentials, request) {
        if (!features.admin || !env.auth.adminPasswordHash) return null;

        // 5 tries per 15 minutes per visitor, on top of scrypt's own cost.
        const limit = rateLimit(`login:${hashIp(clientIp(request))}`, 5, 15 * 60_000);
        if (!limit.ok) throw new TooManyAttempts();

        const email = String(credentials?.email ?? "").trim().toLowerCase();
        const password = String(credentials?.password ?? "");
        // The password is checked even when the email is wrong, so a wrong
        // email and a wrong password take the same time to answer.
        const passwordOk = await verifyPassword(password, env.auth.adminPasswordHash);
        if (email !== env.auth.adminEmail || !passwordOk) return null;

        return { id: "owner", email, name: "Owner" };
      },
    }),
  ],
});
