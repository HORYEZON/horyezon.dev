// lib/login-history/device.ts
//
// Which device a sign-in came from, as exactly as the browser lets us know
// (v1.10, kalamari.arts' Docs/Admin_LoginSecurity_120626.md). Written here rather than taken
// from ua-parser-js: its v2 is AGPL, and the few cases that matter fit in a page.
//
// The user-agent alone is no longer enough on Chromium browsers: Chrome, Edge,
// Samsung Internet and Opera freeze it ("Android 10; K" on every Android,
// "Windows NT 10.0" on Windows 11 too). Their Client Hints carry the real
// platform version, the phone's model and the browser's own name, so the login
// form sends them along (hints-client.ts) and they win over the user-agent
// here. Safari and Firefox have no hints: iPhones and iPads still come out
// right, while a Mac shows as plain "macOS" because Safari freezes its version.
import type { DeviceHints, DeviceInfo } from "./types";

const major = (version: string | undefined | null) => (version ? version.split(".")[0] : "");
const majorMinor = (version: string) => version.split(/[._]/).slice(0, 2).join(".");

/** Brands every Chromium browser lists that name nothing. */
const GENERIC_BRANDS = /^(Chromium|Not[^a-z]*A[^a-z]*Brand.*)$/i;
const BRAND_NAMES: Record<string, string> = {
  "Google Chrome": "Chrome",
  "Microsoft Edge": "Edge",
  "Samsung Internet": "Samsung Internet",
  Opera: "Opera",
  "Opera GX": "Opera GX",
  Brave: "Brave",
  "Yandex Browser": "Yandex",
};

function browserFromHints(hints: DeviceHints): string | null {
  const brands = (hints.browsers ?? []).filter((b) => b.brand && !GENERIC_BRANDS.test(b.brand.trim()));
  if (brands.length === 0) return null;
  // A browser built on Chrome lists "Google Chrome" next to its own name only
  // sometimes; when it names itself, that's the answer.
  const own = brands.find((b) => b.brand !== "Google Chrome") ?? brands[0];
  const name = BRAND_NAMES[own.brand] ?? own.brand;
  return `${name} ${major(own.version)}`.trim();
}

function browserFromUa(ua: string): string | null {
  let m: RegExpExecArray | null;
  if (/FBAN|FBAV/.test(ua)) return "Facebook app";
  if (/Instagram/.test(ua)) return "Instagram app";
  if ((m = /\bLine\/([\d.]+)/.exec(ua))) return "LINE app";
  if ((m = /EdgA?\/([\d.]+)/.exec(ua)) || (m = /EdgiOS\/([\d.]+)/.exec(ua))) return `Edge ${major(m[1])}`;
  if ((m = /SamsungBrowser\/([\d.]+)/.exec(ua))) return `Samsung Internet ${major(m[1])}`;
  if ((m = /OPR\/([\d.]+)/.exec(ua)) || (m = /OPiOS\/([\d.]+)/.exec(ua))) return `Opera ${major(m[1])}`;
  if ((m = /FxiOS\/([\d.]+)/.exec(ua)) || (m = /Firefox\/([\d.]+)/.exec(ua))) return `Firefox ${major(m[1])}`;
  if ((m = /CriOS\/([\d.]+)/.exec(ua)) || (m = /Chrome\/([\d.]+)/.exec(ua))) return `Chrome ${major(m[1])}`;
  if ((m = /Version\/([\d.]+).*Safari\//.exec(ua))) return `Safari ${majorMinor(m[1])}`;
  if (/Safari\//.test(ua)) return "Safari";
  return null;
}

interface Platform {
  os: string | null;
  deviceType: DeviceInfo["deviceType"];
  deviceModel: string | null;
}

function platformFromUa(ua: string): Platform {
  let m: RegExpExecArray | null;
  if (/iPhone/.test(ua)) {
    m = /iPhone OS (\d+)[_.](\d+)/.exec(ua);
    return { os: m ? `iOS ${m[1]}.${m[2]}` : "iOS", deviceType: "phone", deviceModel: "iPhone" };
  }
  if (/iPad/.test(ua)) {
    m = /CPU OS (\d+)[_.](\d+)/.exec(ua);
    return { os: m ? `iPadOS ${m[1]}.${m[2]}` : "iPadOS", deviceType: "tablet", deviceModel: "iPad" };
  }
  if ((m = /Android ([\d.]+)/.exec(ua))) {
    // "Android 10; K" is Chrome's frozen line: the version and model are made up.
    const frozen = /Android 10; K[;)]/.test(ua);
    const model = frozen ? null : (/Android [\d.]+; (?:[a-z]{2}[-_][a-z]{2}; )?([^;)]+?)(?: Build\/|\))/i.exec(ua)?.[1] ?? null);
    return {
      os: frozen ? "Android" : `Android ${major(m[1])}`,
      deviceType: /Mobile/.test(ua) ? "phone" : "tablet",
      deviceModel: model && model !== "K" ? model.trim() : null,
    };
  }
  if ((m = /Windows NT (\d+\.\d+)/.exec(ua))) {
    const names: Record<string, string> = { "10.0": "Windows", "6.3": "Windows 8.1", "6.2": "Windows 8", "6.1": "Windows 7" };
    return { os: names[m[1]] ?? "Windows", deviceType: "computer", deviceModel: null };
  }
  if (/CrOS/.test(ua)) return { os: "ChromeOS", deviceType: "computer", deviceModel: "Chromebook" };
  if ((m = /Mac OS X (\d+)[_.](\d+)/.exec(ua)) || /Macintosh/.test(ua)) {
    // 10.15.7 is the frozen value every current Mac browser sends.
    const version = m && !(m[1] === "10" && m[2] === "15") ? ` ${m[1]}.${m[2]}` : "";
    return { os: `macOS${version}`, deviceType: "computer", deviceModel: "Mac" };
  }
  if (/Linux/.test(ua)) return { os: "Linux", deviceType: "computer", deviceModel: null };
  return { os: null, deviceType: null, deviceModel: null };
}

function applyHints(base: Platform, hints: DeviceHints, ua: string): Platform {
  const out = { ...base };
  const platform = (hints.platform ?? "").trim();
  const version = (hints.platformVersion ?? "").trim();
  if (platform === "Android") {
    if (version) out.os = `Android ${major(version)}`;
    if (hints.model?.trim()) out.deviceModel = hints.model.trim();
    if (hints.mobile !== undefined) out.deviceType = hints.mobile ? "phone" : "tablet";
  } else if (platform === "Windows") {
    // Client Hints count Windows 11 from 13.0.0 up; 1–10 are Windows 10.
    const v = Number(major(version));
    if (version) out.os = v >= 13 ? "Windows 11" : v > 0 ? "Windows 10" : "Windows 7 or 8";
    out.deviceType = "computer";
  } else if (platform === "macOS") {
    if (version) out.os = `macOS ${majorMinor(version)}`;
    out.deviceType = "computer";
    out.deviceModel = "Mac";
  } else if (platform === "Chrome OS") {
    out.os = "ChromeOS";
    out.deviceType = "computer";
    out.deviceModel = "Chromebook";
  }
  // iPadOS Safari asks for the desktop site and says "Macintosh"; only touch gives it away.
  if (/Macintosh/.test(ua) && !platform && (hints.touchPoints ?? 0) > 1) {
    out.os = "iPadOS";
    out.deviceType = "tablet";
    out.deviceModel = "iPad";
  }
  return out;
}

/** The device behind a user-agent, sharpened by Client Hints when the browser sent them. */
export function parseDevice(userAgent: string | null | undefined, hints?: DeviceHints | null): DeviceInfo {
  const ua = userAgent ?? "";
  let platform = platformFromUa(ua);
  if (hints) platform = applyHints(platform, hints, ua);
  const browser = (hints && browserFromHints(hints)) || browserFromUa(ua);
  return { browser, os: platform.os, deviceType: platform.deviceType, deviceModel: platform.deviceModel };
}

/**
 * The hints a request carries by itself (the low-entropy ones every Chromium
 * browser sends): platform, mobile and the brands' major versions. Enough for
 * an OAuth sign-in, which comes back through a redirect, not the login form.
 */
export function hintsFromHeaders(headers: Headers): DeviceHints | null {
  const platform = headers.get("sec-ch-ua-platform")?.replace(/"/g, "").trim();
  const brandsHeader = headers.get("sec-ch-ua");
  if (!platform && !brandsHeader) return null;
  const browsers = [...(brandsHeader ?? "").matchAll(/"([^"]+)";\s*v="([^"]+)"/g)].map((m) => ({ brand: m[1], version: m[2] }));
  return {
    platform: platform || undefined,
    mobile: headers.get("sec-ch-ua-mobile") === "?1" ? true : undefined,
    browsers,
  };
}

/** The login form's hints, as sent: only the expected keys, every string bounded. */
export function sanitizeHints(raw: unknown): DeviceHints | null {
  let value = raw;
  if (typeof value === "string") {
    if (value.length > 2000) return null;
    try {
      value = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const text = (x: unknown) => (typeof x === "string" ? x.slice(0, 64) : undefined);
  const browsers = Array.isArray(v.browsers)
    ? v.browsers
        .slice(0, 6)
        .map((b) => ({ brand: text((b as { brand?: unknown })?.brand) ?? "", version: text((b as { version?: unknown })?.version) ?? "" }))
        .filter((b) => b.brand)
    : undefined;
  return {
    platform: text(v.platform),
    platformVersion: text(v.platformVersion),
    model: text(v.model),
    mobile: typeof v.mobile === "boolean" ? v.mobile : undefined,
    browsers,
    touchPoints: typeof v.touchPoints === "number" && Number.isFinite(v.touchPoints) ? Math.max(0, Math.min(20, Math.round(v.touchPoints))) : undefined,
  };
}
