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
export interface LoginState {
  error: string;
  /** The CredentialsSignin code, for the form to tell steps apart (v1.10). */
  code: string | null;
  /** When it happened: two identical errors in a row still count as two. */
  at: number;
}

/** The words for each sign-in answer (v1.10, kalamari.arts' Docs/Admin_LoginSecurity_120626.md). */
function messageFor(code: string): string {
  const left = /_(\d+)$/.exec(code)?.[1];
  const tries = (n: string) => `${n} ${n === "1" ? "try" : "tries"} left`;
  if (code === "too_many_attempts") return "Too many attempts. Wait 15 minutes, then try again.";
  if (code === "totp_required") return "Enter the code from your authenticator app.";
  if (code === "invalid_code") return "Invalid authenticator or recovery code.";
  if (code.startsWith("wrong_pin_") && left) return `Wrong PIN — ${tries(left)} before it locks for 15 minutes.`;
  if (code === "pin_locked") return "Too many wrong PINs, so it's locked for 15 minutes. Use your authenticator, an emailed code or a recovery code.";
  if (code === "pin_not_set") return "There's no personal PIN set.";
  if (code.startsWith("wrong_email_code_") && left) return `That code isn't right — ${tries(left)}.`;
  if (code === "email_code_expired") return "That code has expired or was already used. Send a new one.";
  return "That email and password don't match.";
}

export async function loginAction(_previous: LoginState | null, formData: FormData): Promise<LoginState | null> {
  // Only the fields this step sent: an absent one must stay absent, not "".
  const extra: Record<string, string> = {};
  for (const name of ["code", "pin", "emailCode", "device"]) {
    const value = formData.get(name);
    if (typeof value === "string" && value) extra[name] = value;
  }
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      ...extra,
      redirectTo: safeCallback(formData.get("callbackUrl")),
    });
    return null;
  } catch (error) {
    if (error instanceof CredentialsSignin) {
      const code = error.code ?? "credentials";
      return { error: messageFor(code), code, at: Date.now() };
    }
    if (error instanceof AuthError) return { error: "Sign-in failed. The server log has the details.", code: null, at: Date.now() };
    throw error;
  }
}

export async function signOutAction() {
  await signOut({ redirectTo: "/admin/login" });
}
