// lib/login-history/server.ts
//
// Reading the sign-in history for Admin → Security and its full list
// (v1.10, kalamari.arts' Docs/Admin_LoginSecurity_120626.md). Rows leave the server with
// their words already made — the time in Manila, "3 h ago", the place, the
// device — so the browser shows exactly what was sent.
import type { LoginEvent } from "@prisma/client";
import { requireDb } from "@/lib/db";
import { agoLabel, countryFlag, deviceLabel, methodLabel, placeLabel, reasonLabel, whenLabel } from "./format";

export type SignInFilter = "all" | "succeeded" | "failed";
export const SIGN_INS_PER_PAGE = 20;

export interface SignInRow {
  id: string;
  succeeded: boolean;
  email: string;
  method: string;
  methodLabel: string;
  reasonLabel: string | null;
  when: string;
  ago: string;
  place: string;
  flag: string;
  /** Region code and time zone, for the place's tooltip. */
  placeDetail: string | null;
  device: string;
  deviceType: string | null;
  ip: string | null;
  newDevice: boolean;
}

export function toSignInRow(event: LoginEvent, now = Date.now()): SignInRow {
  const iso = event.createdAt.toISOString();
  return {
    id: event.id,
    succeeded: event.outcome === "succeeded",
    email: event.email,
    method: event.method,
    methodLabel: methodLabel(event.method),
    reasonLabel: event.outcome === "failed" ? reasonLabel(event.reason) : null,
    when: whenLabel(iso),
    ago: agoLabel(iso, now),
    place: placeLabel(event),
    flag: countryFlag(event.country),
    placeDetail: [event.region && event.country ? `${event.country}-${event.region}` : null, event.timezone].filter(Boolean).join(" · ") || null,
    device: deviceLabel(event),
    deviceType: event.deviceType,
    ip: event.ip,
    newDevice: event.newDevice,
  };
}

function whereFor(filter: SignInFilter) {
  return filter === "all" ? {} : { outcome: filter };
}

/** The Security card's latest few. */
export async function recentSignIns(take = 10): Promise<SignInRow[]> {
  const now = Date.now();
  const rows = await requireDb().loginEvent.findMany({ orderBy: { createdAt: "desc" }, take });
  return rows.map((row) => toSignInRow(row, now));
}

/** One page of the full list, newest first. */
export async function pagedSignIns(page: number, filter: SignInFilter) {
  const where = whereFor(filter);
  const total = await requireDb().loginEvent.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / SIGN_INS_PER_PAGE));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), totalPages);
  const now = Date.now();
  const rows = await requireDb().loginEvent.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: (current - 1) * SIGN_INS_PER_PAGE,
    take: SIGN_INS_PER_PAGE,
  });
  return { rows: rows.map((row) => toSignInRow(row, now)), total, totalPages, page: current };
}
