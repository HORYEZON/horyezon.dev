/**
 * lib/assistant/usage.ts — what Ask Ryan used, per Manila day.
 *
 * Ported from KStudio (lib/chatbot/usage.ts). The daily cap reads it, and
 * Admin → Ask Ryan shows it, so the owner can see when the provider's free
 * plan stops being enough. Without a database the counts are kept in memory
 * (per server instance): the cap still works, roughly.
 */
import "server-only";
import { db } from "@/lib/db";

export type UsageDelta = { answers?: number; capped?: number; failures?: number; promptTokens?: number; completionTokens?: number };
export type UsageDay = Required<UsageDelta> & { day: string };

const ZERO: Required<UsageDelta> = { answers: 0, capped: 0, failures: 0, promptTokens: 0, completionTokens: 0 };
const memory = new Map<string, Required<UsageDelta>>();

/** "2026-11-30": today in Manila. */
export function manilaDay(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(now);
}

export async function recordUsage(delta: UsageDelta, now: Date = new Date()): Promise<void> {
  const counts = { ...ZERO, ...delta };
  const day = manilaDay(now);
  if (!db) {
    const current = memory.get(day) ?? { ...ZERO };
    for (const key of Object.keys(ZERO) as Array<keyof UsageDelta>) current[key] += counts[key];
    memory.set(day, current);
    return;
  }
  await db.assistantUsage.upsert({
    where: { day },
    create: { day, ...counts },
    update: Object.fromEntries(Object.entries(counts).map(([key, value]) => [key, { increment: value }])),
  });
}

/** AI answers given so far today. */
export async function answersToday(now: Date = new Date()): Promise<number> {
  const day = manilaDay(now);
  if (!db) return memory.get(day)?.answers ?? 0;
  const row = await db.assistantUsage.findUnique({ where: { day }, select: { answers: true } });
  return row?.answers ?? 0;
}

/** The last `days` days, newest first, zeros for quiet days. */
export async function recentUsage(days = 14, now: Date = new Date()): Promise<UsageDay[]> {
  const keys = Array.from({ length: days }, (_, i) => manilaDay(new Date(now.getTime() - i * 86_400_000)));
  const rows = db ? await db.assistantUsage.findMany({ where: { day: { in: keys } } }) : [];
  return keys.map((day) => {
    const row = rows.find((r) => r.day === day);
    const fromMemory = memory.get(day);
    return { day, ...ZERO, ...(fromMemory ?? {}), ...(row ? { answers: row.answers, capped: row.capped, failures: row.failures, promptTokens: row.promptTokens, completionTokens: row.completionTokens } : {}) };
  });
}
