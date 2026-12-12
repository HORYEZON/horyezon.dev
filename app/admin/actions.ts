/**
 * app/admin/actions.ts — server actions shared by the admin.
 *
 * Signing in moved to the login form itself in v1.12 (Face ID / fingerprint
 * needs the browser's prompt between the password and the sign-in); its
 * callback check is lib/auth/safe-callback.ts.
 */
"use server";

import { signOut } from "@/auth";

export async function signOutAction() {
  await signOut({ redirectTo: "/admin/login" });
}
