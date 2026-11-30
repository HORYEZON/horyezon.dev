/**
 * lib/security/csp.ts — the Content-Security-Policy, built from what's
 * configured. Imported by next.config.ts (so: no server-only imports here).
 *
 * What each source is for:
 *   script-src 'unsafe-inline'  Next's inline bootstrap scripts and the theme
 *                               script that runs before first paint. A nonce
 *                               would make every page dynamic (no static or
 *                               ISR pages), which costs more than it buys here.
 *   'unsafe-eval' (dev only)    React Refresh in `next dev`.
 *   style-src 'unsafe-inline'   the stylesheet is inlined (experimental.inlineCss)
 *                               and some components set style="".
 *   img-src https:              image fields accept any pasted https URL.
 *   connect-src R2              the admin's uploads go straight to the bucket
 *                               (a presigned PUT), not through this site.
 *   worker-src blob:            the Museum Room's 3D text (troika) runs in a
 *   script-src blob:            worker made from a blob, which then loads
 *                               more blob scripts with importScripts().
 *   vercel.live (previews)      Vercel's comment toolbar on preview deployments.
 */
export type CspOptions = {
  /** `next dev` (React Refresh needs eval). */
  development: boolean;
  /** R2_ACCOUNT_ID: uploads PUT to https://<id>.r2.cloudflarestorage.com. */
  r2AccountId?: string;
  /** VERCEL_ENV === "preview". */
  preview: boolean;
};

export function contentSecurityPolicy({ development, r2AccountId, preview }: CspOptions): string {
  const r2 = r2AccountId ? `https://${r2AccountId}.r2.cloudflarestorage.com` : null;
  const live = preview ? "https://vercel.live" : null;

  const directives: Record<string, Array<string | null | false>> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", "blob:", development && "'unsafe-eval'", live],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", r2, live, preview && "wss://ws-us3.pusher.com"],
    "worker-src": ["'self'", "blob:"],
    "frame-src": [live ?? "'none'"],
    "frame-ancestors": ["'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "manifest-src": ["'self'"],
  };

  return Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.filter(Boolean).join(" ")}`)
    .join("; ");
}
