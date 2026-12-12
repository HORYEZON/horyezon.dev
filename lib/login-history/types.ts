// lib/login-history/types.ts
//
// The sign-in history's shapes and words (v1.10, kalamari.arts' Docs/Admin_LoginSecurity_120626.md).
// Browser-safe: the Security page and its full list read the labels from here.

export type LoginOutcome = "succeeded" | "failed";

/** How the attempt tried to get in. A failed one is named by the step it failed at. */
export type LoginMethod =
  | "password"
  | "authenticator"
  | "recovery-code"
  | "email-code"
  | "pin"
  | "passkey"
  | "google"
  | "facebook";

/** Why a failed attempt failed. Coarse on purpose, as lib/auth.ts's logLoginAttempt explains. */
export type LoginFailReason =
  | "unknown-account"
  | "bad-password"
  | "bad-totp-code"
  | "bad-email-code"
  | "email-code-expired"
  | "bad-pin"
  | "pin-locked"
  | "pin-not-set"
  | "not-admin";

export const METHOD_LABELS: Record<LoginMethod, string> = {
  password: "Password",
  authenticator: "Authenticator",
  "recovery-code": "Recovery code",
  "email-code": "Email code",
  pin: "Personal PIN",
  passkey: "Fingerprint / Face ID",
  google: "Google",
  facebook: "Facebook",
};

export const REASON_LABELS: Record<LoginFailReason, string> = {
  "unknown-account": "No account with that email",
  "bad-password": "Wrong password",
  "bad-totp-code": "Wrong code",
  "bad-email-code": "Wrong email code",
  "email-code-expired": "Email code expired",
  "bad-pin": "Wrong PIN",
  "pin-locked": "PIN locked",
  "pin-not-set": "No PIN set",
  "not-admin": "Not an admin account",
};

/** What the browser's Client Hints add to the user-agent (lib/login-history/hints-client.ts). */
export interface DeviceHints {
  platform?: string;
  platformVersion?: string;
  model?: string;
  mobile?: boolean;
  /** Brand and full version, e.g. { brand: "Google Chrome", version: "131.0.6778.86" }. */
  browsers?: { brand: string; version: string }[];
  /** navigator.maxTouchPoints: tells an iPad (which says "Macintosh") from a Mac. */
  touchPoints?: number;
}

export interface DeviceInfo {
  browser: string | null;
  os: string | null;
  deviceType: "phone" | "tablet" | "computer" | null;
  deviceModel: string | null;
}

export interface GeoInfo {
  city: string | null;
  region: string | null;
  /** ISO 3166-1 alpha-2, e.g. "PH". */
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  timezone: string | null;
}

/** A row as the pages show it. */
export interface LoginEventView {
  id: string;
  createdAt: string;
  email: string;
  outcome: LoginOutcome;
  method: string;
  reason: string | null;
  ip: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  timezone: string | null;
  browser: string | null;
  os: string | null;
  deviceType: string | null;
  deviceModel: string | null;
  newDevice: boolean;
}

/** How long rows are kept (pruned now and then, on a write). */
export const LOGIN_HISTORY_DAYS = 180;
