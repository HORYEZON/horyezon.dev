/**
 * lib/assistant/answer.ts — answering one question, streamed.
 *
 * Ported from KStudio's Docent (lib/chatbot/landing.ts). The route
 * (app/api/assistant) checks who's asking; this decides whether the AI may
 * answer, and streams the answer:
 *
 * - Off, saved-answers-only, no provider, or past today's cap: a 503 with
 *   { mode: "faq", reason }, and the widget falls back to the saved answers.
 * - Otherwise the question (redacted) and the last few messages go to the
 *   provider with the site's facts. The response starts only once the first
 *   words have arrived, so a provider that fails before then is still a 503
 *   the widget can explain, not a broken stream.
 * - When the answer is done: the day's usage, and the exchange in the
 *   transcripts if the owner keeps them (old ones are pruned either way).
 */
import "server-only";
import { z } from "zod";
import { getSiteSettings } from "@/lib/content";
import type { AssistantSettings } from "@/lib/content/site";
import { HttpError } from "@/lib/http";
import { buildFacts, systemPrompt } from "./knowledge";
import { ChatProviderError, isAssistantConnected, streamChat, type ChatMessage, type ChatUsage, type StreamPart } from "./provider";
import { redactPersonalDetails } from "./redact";
import { CONVERSATION_ID, appendExchange, conversationLength, newConversationId, pruneConversations } from "./transcripts";
import { answersToday, recordUsage } from "./usage";

export const ASSISTANT_LIMITS = {
  questionChars: 500,
  /** Earlier messages the AI sees (the question excluded). */
  historyMessages: 8,
  historyAnswerChars: 1500,
  /** Room for a short answer, and the little thinking a reasoning model does first. */
  answerTokens: 900,
  /** Messages in one conversation before the widget asks for a fresh one. */
  conversationMessages: 40,
};

export const assistantRequestSchema = z
  .object({
    conversationId: z.string().regex(CONVERSATION_ID).optional(),
    page: z.string().trim().max(200).regex(/^\/\S*$/).optional(),
    messages: z
      .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) }))
      .min(1)
      .max(60),
  })
  .superRefine((value, ctx) => {
    const last = value.messages[value.messages.length - 1];
    if (last.role !== "user") ctx.addIssue({ code: "custom", message: "End with the visitor's question." });
    const question = last.content.trim();
    if (!question) ctx.addIssue({ code: "custom", message: "Type a question first." });
    if (question.length > ASSISTANT_LIMITS.questionChars) ctx.addIssue({ code: "custom", message: `Keep a question under ${ASSISTANT_LIMITS.questionChars} characters.` });
  });

export type AssistantRequest = z.infer<typeof assistantRequestSchema>;
export type FaqReason = "off" | "faq" | "unconfigured" | "capped" | "unavailable";

const FAQ_MESSAGES: Record<FaqReason, string> = {
  off: "Ask Ryan isn't on right now.",
  faq: "I can answer the questions below. For anything else, Ryan reads every message on the contact page.",
  unconfigured: "I can answer the questions below. For anything else, Ryan reads every message on the contact page.",
  capped: "I'm resting until tomorrow. The questions below still have answers, and Ryan reads every message on the contact page.",
  unavailable: "I couldn't answer just now. Try again in a minute, or pick a question below.",
};

const faqOnly = (reason: FaqReason) => new HttpError(503, FAQ_MESSAGES[reason], { mode: "faq", reason });

/** The conversation as the AI sees it: the last few messages, redacted and trimmed. */
export function promptMessages(settings: AssistantSettings, facts: string, owner: string, messages: AssistantRequest["messages"], now: Date): ChatMessage[] {
  const history = messages.slice(-(ASSISTANT_LIMITS.historyMessages + 1));
  return [
    { role: "system", content: systemPrompt(settings, facts, owner, now) },
    ...history.map((message): ChatMessage => {
      const content = message.content.trim();
      return message.role === "user"
        ? { role: "user", content: redactPersonalDetails(content.slice(0, ASSISTANT_LIMITS.questionChars)) }
        : { role: "assistant", content: content.slice(0, ASSISTANT_LIMITS.historyAnswerChars) };
    }),
  ];
}

export type StreamedAnswer = { stream: ReadableStream<Uint8Array>; conversationId: string | null };

export async function startAnswer(body: AssistantRequest, { signal, ipHash, now = new Date() }: { signal: AbortSignal; ipHash: string; now?: Date }): Promise<StreamedAnswer> {
  const site = await getSiteSettings();
  const settings = site.assistant;
  if (!site.features.assistant || settings.mode === "off") throw faqOnly("off");
  if (settings.mode === "faq" || settings.dailyCap === 0) throw faqOnly("faq");
  if (!isAssistantConnected()) throw faqOnly("unconfigured");

  const tooLong = new HttpError(429, "This chat is getting long. Start a fresh one with the ↺ button.", { reason: "long" });
  if (body.messages.length > ASSISTANT_LIMITS.conversationMessages) throw tooLong;
  const keep = settings.saveTranscripts;
  if (keep && body.conversationId && (await conversationLength(body.conversationId)) >= ASSISTANT_LIMITS.conversationMessages) throw tooLong;

  if ((await answersToday(now)) >= settings.dailyCap) {
    await recordUsage({ capped: 1 }, now);
    throw faqOnly("capped");
  }

  const facts = await buildFacts();
  const question = redactPersonalDetails(body.messages[body.messages.length - 1].content.trim());
  // Our own switch, so a cancelled stream stops the provider too.
  const upstream = new AbortController();
  const parts = streamChat({
    model: settings.model,
    messages: promptMessages(settings, facts, site.person.name, body.messages, now),
    maxTokens: ASSISTANT_LIMITS.answerTokens,
    temperature: 0.3,
    reasoning: "low",
    signal: AbortSignal.any([signal, upstream.signal]),
  });

  // Wait for the first words before answering 200.
  let answer = "";
  let usage: ChatUsage | null = null;
  const take = (part: StreamPart) => {
    if ("text" in part) answer += part.text;
    else if ("usage" in part) usage = part.usage;
  };
  try {
    while (!answer) {
      const next = await parts.next();
      if (next.done) break;
      take(next.value);
    }
  } catch (error) {
    if (signal.aborted) throw error;
    console.error("[assistant] the provider failed", error instanceof ChatProviderError ? error.message : error);
    await recordUsage({ failures: 1 }, now);
    throw faqOnly("unavailable");
  }
  if (!answer) {
    await recordUsage({ failures: 1 }, now);
    throw faqOnly("unavailable");
  }

  const conversationId = keep ? (body.conversationId ?? newConversationId()) : null;
  const encoder = new TextEncoder();
  let finished = false;
  const finish = async () => {
    if (finished) return;
    finished = true;
    const used = usage as ChatUsage | null;
    try {
      await recordUsage({ answers: 1, promptTokens: used?.promptTokens ?? 0, completionTokens: used?.completionTokens ?? 0 }, now);
      if (conversationId) {
        await appendExchange({ id: conversationId, page: body.page ?? null, question, answer: answer.trim().slice(0, 4000), ipHash, retentionDays: settings.retentionDays });
      } else {
        await pruneConversations(settings.retentionDays);
      }
    } catch (error) {
      console.error("[assistant] couldn't record the answer", error);
    }
  };

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(answer));
    },
    async pull(controller) {
      try {
        // Keep going until there's text to hand over: a pull that enqueues
        // nothing (a usage report) isn't followed by another, and the stream stalls.
        while (true) {
          const next = await parts.next();
          if (next.done) {
            await finish();
            controller.close();
            return;
          }
          const before = answer.length;
          take(next.value);
          if (answer.length > before) {
            controller.enqueue(encoder.encode(answer.slice(before)));
            return;
          }
        }
      } catch (error) {
        // The provider broke off mid-answer: keep what was said.
        if (!signal.aborted) console.error("[assistant] the answer broke off", error instanceof ChatProviderError ? error.message : error);
        await finish();
        controller.close();
      }
    },
    async cancel() {
      upstream.abort();
      await parts.return(undefined);
    },
  });

  return { stream, conversationId };
}
