/**
 * lib/storage/cache.ts — the Cache-Control every upload is stored with.
 *
 * Ported from kalamari.arts. Dependency-free on purpose: the server side
 * (r2.ts, with the AWS SDK) and the browser side (browser.ts) both need it.
 *
 * Every upload gets a fresh, never-reused name, so the file at a URL never
 * changes. That makes a one-year cache safe, and lets Cloudflare's edge serve
 * repeat visits without touching the bucket. A presigned PUT signs this
 * header too, so the browser must send exactly this string.
 */
export const IMMUTABLE_CACHE = "public, max-age=31536000, immutable";
