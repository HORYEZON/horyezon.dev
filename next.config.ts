/**
 * next.config.ts — Next.js configuration.
 *
 * Kept small on purpose. Three things live here:
 *  1. Security headers sent with every response, including the
 *     Content-Security-Policy (built in lib/security/csp.ts, where each
 *     allowance is explained).
 *  2. Images are served as they are: pre-sized WebP from R2, so the Vercel
 *     image optimizer and its monthly quota are never involved.
 *  3. BUILD_TIME and BUILD_COMMIT, baked in at build so the footer can say
 *     which deploy you're looking at. On Vercel the commit comes from
 *     VERCEL_GIT_COMMIT_SHA instead (lib/env.ts prefers it).
 */
import { execSync } from "node:child_process";
import type { NextConfig } from "next";
import { contentSecurityPolicy } from "./lib/security/csp";

/** The current git commit, for local builds. Empty outside a git checkout. */
function gitCommit(): string {
  try {
    return execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return "";
  }
}

const securityHeaders = [
  // Browsers must not guess a file's type from its contents.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Other sites see only our origin, never the full URL a visitor came from.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Nobody may put this site in a frame (clickjacking).
  { key: "X-Frame-Options", value: "DENY" },
  // Browser features no page uses stay switched off.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  // HTTPS only, for a year. (Browsers ignore this on http://localhost.)
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  // Windows this site opens can't reach back into it, and vice versa.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  // What the page may load, and from where.
  {
    key: "Content-Security-Policy",
    value: contentSecurityPolicy({
      development: process.env.NODE_ENV !== "production",
      r2AccountId: process.env.R2_ACCOUNT_ID?.trim() || undefined,
      preview: process.env.VERCEL_ENV === "preview",
      museumLiveUrl: process.env.MUSEUM_LIVE_URL?.trim() || undefined,
    }),
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The pages that read their address (/log, release notes: ?page=, ?from=)
  // render per request, and Next would stream their <title>, description and
  // canonical into the page after the first bytes for everyone but known
  // crawlers. Every visitor gets them in the <head> instead: what a browser,
  // a link preview and a crawler read is the same. It costs only the time to
  // read the address and the cached content first.
  htmlLimitedBots: /.*/,
  experimental: {
    // Puts the (small, purged) stylesheet inside the HTML instead of a
    // separate render-blocking request: about 130–270ms off the first paint
    // on Lighthouse's simulated phone.
    inlineCss: true,
  },
  images: { unoptimized: true },
  env: {
    BUILD_TIME: new Date().toISOString(),
    BUILD_COMMIT: process.env.VERCEL_GIT_COMMIT_SHA || gitCommit(),
  },
  // The share cards read their fonts off disk (lib/og.tsx). They're drawn at
  // build, but a card redrawn after an admin save runs inside a function that
  // has no public/ folder unless the files are traced in here (kalamari lesson).
  outputFileTracingIncludes: {
    "/opengraph-image": ["./public/fonts/SpaceGrotesk-*.ttf"],
    // A per-project card's route gets a hash suffix (/work/[slug]/opengraph-image-xxxx), hence the glob.
    "/work/**": ["./public/fonts/SpaceGrotesk-*.ttf"],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // @font-face requests are CORS requests; the museum's 3D text loads these.
      { source: "/fonts/:path*", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
    ];
  },
};

export default nextConfig;
