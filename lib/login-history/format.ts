// lib/login-history/format.ts
//
// How a sign-in reads on the Security page and its full list (v1.10,
// kalamari.arts' Docs/Admin_LoginSecurity_120626.md). Times are in Manila time, said so, and
// worked out on the server with the page, so the browser never recomputes
// them into something different from what it was sent.
import {
  METHOD_LABELS,
  REASON_LABELS,
  type LoginEventView,
  type LoginFailReason,
  type LoginMethod,
} from "./types";

export const HISTORY_TIME_ZONE = "Asia/Manila";

export function methodLabel(method: string): string {
  return METHOD_LABELS[method as LoginMethod] ?? method;
}

export function reasonLabel(reason: string | null): string | null {
  if (!reason) return null;
  return REASON_LABELS[reason as LoginFailReason] ?? reason;
}

/** 🇵🇭 from "PH": two regional-indicator letters. */
export function countryFlag(country: string | null): string {
  if (!country || !/^[A-Z]{2}$/.test(country)) return "";
  return String.fromCodePoint(...[...country].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

let regionNames: Intl.DisplayNames | null = null;
export function countryName(country: string | null): string | null {
  if (!country) return null;
  try {
    regionNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    return regionNames.of(country) ?? country;
  } catch {
    return country;
  }
}

/** "Quezon City, Philippines", "Philippines", or "Unknown place". */
export function placeLabel(event: Pick<LoginEventView, "city" | "country">): string {
  const parts = [event.city, countryName(event.country)].filter(Boolean);
  return parts.length ? parts.join(", ") : "Unknown place";
}

/** "SM-S918B · Android 14 · Chrome 131", "iPhone · iOS 18.5 · Safari 18.5". */
export function deviceLabel(event: Pick<LoginEventView, "deviceModel" | "os" | "browser">): string {
  const os = event.os && event.deviceModel && event.os.startsWith(event.deviceModel) ? null : event.os;
  const parts = [event.deviceModel, os, event.browser].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Unknown device";
}

const WHEN = new Intl.DateTimeFormat("en-PH", {
  timeZone: HISTORY_TIME_ZONE,
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

/** "Dec 6, 2026, 9:14 PM", in Manila time. */
export function whenLabel(iso: string): string {
  return WHEN.format(new Date(iso));
}

/** "just now", "5 min ago", "3 h ago", "2 days ago", "4 months ago". */
export function agoLabel(iso: string, now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 31) return days === 1 ? "yesterday" : `${days} days ago`;
  const months = Math.round(days / 30);
  return months <= 1 ? "a month ago" : `${months} months ago`;
}
