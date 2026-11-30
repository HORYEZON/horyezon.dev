/**
 * app/admin/actions.ts — server actions shared by the admin.
 */
"use server";

import { AuthError, CredentialsSignin } from "next-auth";
import { signIn, signOut } from "@/auth";

/**
 * Where to go after signing in: only a page inside the admin. NextAuth hands
 * over a full URL (http://host/admin/projects); only its path is kept, so a
 * crafted callbackUrl can never send anyone to another site.
 */
function safeCallback(value: FormDataEntryValue | null): string {
  let path = typeof value === "string" ? value : "";
  try {
    if (/^https?:\/\//i.test(path)) {
      const url = new URL(path);
      path = `${url.pathname}${url.search}`;
    }
  } catch {
    path = "";
  }
  return path.startsWith("/admin") && !path.startsWith("//") && !path.startsWith("/admin/login") ? path : "/admin";
}

/**
 * The login form's action. On success NextAuth redirects (by throwing a
 * redirect, which must be re-thrown); on failure this returns the message.
 */
export async function loginAction(_previous: string | null, formData: FormData): Promise<string | null> {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: safeCallback(formData.get("callbackUrl")),
    });
    return null;
  } catch (error) {
    if (error instanceof CredentialsSignin) {
      return error.code === "too_many_attempts" ? "Too many attempts. Wait 15 minutes, then try again." : "That email and password don't match.";
    }
    if (error instanceof AuthError) return "Sign-in failed. The server log has the details.";
    throw error;
  }
}

export async function signOutAction() {
  await signOut({ redirectTo: "/admin/login" });
}
