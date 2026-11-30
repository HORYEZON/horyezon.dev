/**
 * lib/assistant/widget.ts — what the site's layout hands the Ask Ryan widget.
 *
 * Ported from KStudio (lib/chatbot/widget.ts): whether it shows at all,
 * whether it takes typed questions, and the saved answers it always gives
 * itself. Whether today's cap is spent isn't checked here (that would be a
 * database read on every page): the first question finds out, and the
 * widget falls back then.
 */
import "server-only";
import type { SiteSettings } from "@/lib/content/site";
import { isAssistantConnected } from "./provider";

export type AssistantWidget = {
  /** ai: typed questions too; faq: the saved answers only. */
  mode: "ai" | "faq";
  name: string;
  greeting: string;
  questions: Array<{ question: string; answer: string }>;
  /** Said before the first typed question when conversations are kept. */
  keepNotice: string | null;
};

/** The widget's props, or null when there's nothing for it to do. */
export function assistantWidget(site: SiteSettings): AssistantWidget | null {
  const settings = site.assistant;
  if (!site.features.assistant || settings.mode === "off") return null;
  const mode = settings.mode === "ai" && settings.dailyCap > 0 && isAssistantConnected() ? "ai" : "faq";
  if (mode === "faq" && settings.savedAnswers.length === 0) return null;
  const days = settings.retentionDays;
  return {
    mode,
    name: settings.name,
    greeting: settings.greeting,
    questions: settings.savedAnswers,
    keepNotice: settings.saveTranscripts
      ? `Chats are kept for ${days} day${days === 1 ? "" : "s"} to improve the answers, with emails and phone numbers removed. Please don't share personal details.`
      : null,
  };
}
