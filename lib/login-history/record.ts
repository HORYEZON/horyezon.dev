// lib/login-history/record.ts
//
// Writes one sign-in attempt to the history (v1.10, kalamari.arts' Docs/Admin_LoginSecurity_120626.md):
// Admin → Security → Sign-in history. Best-effort like the Activity Log —
// a failed write is logged and never blocks or fails the sign-in itself.
import { requireDb } from "@/lib/db";
import { hintsFromHeaders, parseDevice } from "./device";
import { geoFromHeaders, ipFromHeaders } from "./geo";
import { LOGIN_HISTORY_DAYS, type DeviceHints, type LoginFailReason, type LoginMethod, type LoginOutcome } from "./types";

export interface LoginEventInput {
  headers: Headers;
  email: string;
  outcome: LoginOutcome;
  method: LoginMethod;
  reason?: LoginFailReason;
  userId?: string | null;
  /** The login form's Client Hints; without them, the ones the request carries. */
  hints?: DeviceHints | null;
  newDevice?: boolean;
}

/** Roughly one write in fifty also clears rows past the keeping window. */
const PRUNE_ODDS = 0.02;

export async function recordLoginEvent(input: LoginEventInput): Promise<void> {
  try {
    const userAgent = input.headers.get("user-agent")?.slice(0, 500) ?? null;
    const device = parseDevice(userAgent, input.hints ?? hintsFromHeaders(input.headers));
    const geo = geoFromHeaders(input.headers);
    await requireDb().loginEvent.create({
      data: {
        userId: input.userId ?? null,
        email: input.email.trim().toLowerCase().slice(0, 254),
        outcome: input.outcome,
        method: input.method,
        reason: input.reason ?? null,
        ip: ipFromHeaders(input.headers),
        ...geo,
        userAgent,
        browser: device.browser,
        os: device.os,
        deviceType: device.deviceType,
        deviceModel: device.deviceModel?.slice(0, 64) ?? null,
        newDevice: input.newDevice ?? false,
      },
    });
    if (Math.random() < PRUNE_ODDS) {
      await requireDb().loginEvent.deleteMany({
        where: { createdAt: { lt: new Date(Date.now() - LOGIN_HISTORY_DAYS * 86_400_000) } },
      });
    }
  } catch (error) {
    console.error("[login-history] failed to record a sign-in", error);
  }
}
