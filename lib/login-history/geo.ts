// lib/login-history/geo.ts
//
// Where a sign-in came from, by its IP (v1.10, kalamari.arts' Docs/Admin_LoginSecurity_120626.md).
// Vercel looks the IP up for every request and passes the answer in headers,
// so this costs nothing and sends nothing anywhere. City-level, and it's where
// the connection comes *out*: behind a VPN or Zscaler, that's their city.
// Locally there are no such headers, and the place reads "Unknown place".
import type { GeoInfo } from "./types";

function decoded(value: string | null): string | null {
  if (!value) return null;
  try {
    return decodeURIComponent(value).slice(0, 120);
  } catch {
    return value.slice(0, 120);
  }
}

function coordinate(value: string | null, limit: number): number | null {
  if (!value) return null;
  const n = Number(value);
  return Number.isFinite(n) && Math.abs(n) <= limit ? n : null;
}

export function geoFromHeaders(headers: Headers): GeoInfo {
  const country = headers.get("x-vercel-ip-country")?.trim().toUpperCase() ?? "";
  return {
    // Vercel URL-encodes the city ("Quezon%20City").
    city: decoded(headers.get("x-vercel-ip-city")),
    // The ISO 3166-2 subdivision without its country, e.g. "00" (Metro Manila) or "CA".
    region: decoded(headers.get("x-vercel-ip-country-region"))?.slice(0, 12) ?? null,
    country: /^[A-Z]{2}$/.test(country) ? country : null,
    latitude: coordinate(headers.get("x-vercel-ip-latitude"), 90),
    longitude: coordinate(headers.get("x-vercel-ip-longitude"), 180),
    timezone: headers.get("x-vercel-ip-timezone")?.slice(0, 64) ?? null,
  };
}

/** The first address of x-forwarded-for, which Vercel sets; null locally without it. */
export function ipFromHeaders(headers: Headers): string | null {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim().slice(0, 64) || null;
  return headers.get("x-real-ip")?.trim().slice(0, 64) || null;
}
