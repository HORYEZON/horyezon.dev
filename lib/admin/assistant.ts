/**
 * lib/admin/assistant.ts — what Admin → Ask Ryan shows besides its settings.
 *
 * Shared by the page (app/admin/(panel)/assistant) and the API
 * (GET /api/admin/assistant), so both report the same thing. Provider names
 * only: an API key never leaves the server.
 */
import "server-only";
import { chatProviders } from "@/lib/assistant/provider";
import { recentConversations, type ConversationSummary } from "@/lib/assistant/transcripts";
import { recentUsage, type UsageDay } from "@/lib/assistant/usage";

export type AssistantOverview = {
  connected: boolean;
  /** e.g. [{ label: "Groq", fallback: false, model: null }]; model null = the saved one. */
  providers: Array<{ label: string; fallback: boolean; model: string | null }>;
  /** Newest day first, Manila days. */
  usage: UsageDay[];
  conversations: ConversationSummary[];
};

export async function assistantOverview(): Promise<AssistantOverview> {
  const providers = chatProviders().map(({ label, fallback, model }) => ({ label, fallback, model }));
  const [usage, conversations] = await Promise.all([recentUsage(14), recentConversations(30)]);
  return { connected: providers.length > 0, providers, usage, conversations };
}
