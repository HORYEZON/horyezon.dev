/**
 * next.config.ts — Next.js configuration.
 *
 * Kept small on purpose. Three things live here:
 *  1. Security headers sent with every response. (The Content-Security-Policy
 *     joins them in Phase 7, once every feature that needs an origin exists.)
 *  2. Images are served as they are: pre-sized WebP from R2, so the Vercel
 *     image optimizer and its monthly quota are never involved.
 *  3. BUILD_TIME, baked in at build so the footer can say when this deploy was made.
 */
import type { NextConfig } from "next";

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
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: { unoptimized: true },
  env: {
    BUILD_TIME: new Date().toISOString(),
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
