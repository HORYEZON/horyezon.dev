/**
 * lib/assistant/transcripts.ts — kept conversations (when Admin → Ask Ryan
 * keeps them), so the owner can see what visitors ask and improve the notes
 * and saved answers. Ported in spirit from KStudio's transcripts.
 *
 * What's stored was already redacted (lib/assistant/redact.ts). Conversations
 * older than the retention period are deleted after every typed answer, kept
 * or not, and by the daily cron (pruneConversations), so turning "Keep
 * conversations" off doesn't leave the old ones behind. Without a database
 * nothing is kept.
 */
import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";

export const CONVERSATION_ID = /^[A-Za-z0-9_-]{16,32}$/;

export function newConversationId(): string {
  return randomBytes(16).toString("base64url");
}

type Exchange = { role: "user" | "assistant"; content: string };

export async function conversationLength(id: string): Promise<number> {
  if (!db) return 0;
  const row = await db.assistantConversation.findUnique({ where: { id }, select: { messages: true } });
  return Array.isArray(row?.messages) ? row.messages.length : 0;
}

export async function appendExchange({
  id,
  page,
  question,
  answer,
  ipHash,
  retentionDays,
}: {
  id: string;
  page: string | null;
  question: string;
  answer: string;
  ipHash: string;
  retentionDays: number;
}): Promise<void> {
  if (!db) return;
  const exchange: Exchange[] = [
    { role: "user", content: question },
    { role: "assistant", content: answer },
  ];
  const existing = await db.assistantConversation.findUnique({ where: { id }, select: { messages: true } });
  if (existing) {
    const messages = [...(Array.isArray(existing.messages) ? (existing.messages as Exchange[]) : []), ...exchange];
    await db.assistantConversation.update({ where: { id }, data: { messages } });
  } else {
    await db.assistantConversation.create({ data: { id, messages: exchange, pagePath: page, ipHash } });
  }
  await pruneConversations(retentionDays);
}

/** Retention: deletes conversations untouched for longer than the setting allows. Returns how many. */
export async function pruneConversations(retentionDays: number, now: Date = new Date()): Promise<number> {
  if (!db) return 0;
  const { count } = await db.assistantConversation.deleteMany({ where: { updatedAt: { lt: new Date(now.getTime() - retentionDays * 86_400_000) } } });
  return count;
}

export type ConversationSummary = { id: string; pagePath: string | null; createdAt: string; messages: Exchange[] };

export async function recentConversations(limit = 30): Promise<ConversationSummary[]> {
  if (!db) return [];
  const rows = await db.assistantConversation.findMany({ orderBy: { updatedAt: "desc" }, take: limit });
  return rows.map((row) => ({
    id: row.id,
    pagePath: row.pagePath,
    createdAt: row.createdAt.toISOString(),
    messages: Array.isArray(row.messages) ? (row.messages as Exchange[]) : [],
  }));
}
