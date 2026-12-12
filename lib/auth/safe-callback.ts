/**
 * lib/auth/safe-callback.ts — where to go after signing in: only a page inside
 * the admin. NextAuth hands over a full URL (http://host/admin/projects); only
 * its path is kept, so a crafted callbackUrl can never send anyone to another
 * site. Used by the login page (moved here from app/admin/actions.ts in v1.12,
 * when the login form started signing in from the browser).
 */
export function safeCallback(value: unknown): string {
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
