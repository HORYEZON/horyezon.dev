import { beforeEach, describe, expect, it, vi } from "vitest";
import { builtInSite } from "@/content/site";
import type { SiteSettings } from "@/lib/content/site";
import { HttpError } from "@/lib/http";

// No database (usage is counted in memory), settings from the test, and a
// provider that's connected and answers whatever each test says.
vi.mock("@/lib/db", () => ({ db: null }));
vi.mock("@/lib/content", () => ({ getSiteSettings: vi.fn() }));
vi.mock("./knowledge", async (importOriginal) => ({ ...(await importOriginal<typeof import("./knowledge")>()), buildFacts: vi.fn(async () => "Ryan builds kalamari.arts.") }));
vi.mock("./provider", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./provider")>()),
  isAssistantConnected: vi.fn(() => true),
  streamChat: vi.fn(),
}));

const { getSiteSettings } = await import("@/lib/content");
const { isAssistantConnected, streamChat, ChatProviderError } = await import("./provider");
const { ASSISTANT_LIMITS, assistantRequestSchema, promptMessages, startAnswer } = await import("./answer");
const { systemPrompt } = await import("./knowledge");
const { answersToday, recordUsage } = await import("./usage");

function settingsWith(assistant: Partial<SiteSettings["assistant"]> = {}, features: Partial<SiteSettings["features"]> = {}): SiteSettings {
  return { ...builtInSite, features: { ...builtInSite.features, ...features }, assistant: { ...builtInSite.assistant, saveTranscripts: false, ...assistant } };
}

const ask = (content: string) => ({ messages: [{ role: "user" as const, content }] });
const signal = new AbortController().signal;

/** The 503 { mode: "faq", reason } that sends the widget to its saved answers. */
async function faqReason(promise: Promise<unknown>): Promise<string | undefined> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e
  );
  expect(error).toBeInstanceOf(HttpError);
  expect((error as HttpError).status).toBe(503);
  expect((error as HttpError).extra?.mode).toBe("faq");
  return (error as HttpError).extra?.reason as string | undefined;
}

async function* answerParts(...texts: string[]) {
  yield { provider: "Groq" };
  for (const text of texts) yield { text };
  yield { usage: { promptTokens: 120, completionTokens: 12 } };
}

async function readAll(stream: ReadableStream<Uint8Array>): Promise<string> {
  return new Response(stream).text();
}

beforeEach(() => {
  vi.mocked(getSiteSettings).mockResolvedValue(settingsWith());
  vi.mocked(isAssistantConnected).mockReturnValue(true);
  vi.mocked(streamChat).mockReset();
});

// ─── The request ──────────────────────────────────────────────────────────────

describe("assistantRequestSchema", () => {
  it("takes a conversation that ends with the visitor's question", () => {
    const ok = assistantRequestSchema.safeParse({
      conversationId: "abcdefghijklmnopqrstuv",
      page: "/work",
      messages: [
        { role: "user", content: "Hi" },
        { role: "assistant", content: "Hello!" },
        { role: "user", content: "What has he built?" },
      ],
    });
    expect(ok.success).toBe(true);
  });

  it("refuses an answer last, an empty question, a long one, or a bad id", () => {
    expect(assistantRequestSchema.safeParse({ messages: [{ role: "assistant", content: "Hi" }] }).success).toBe(false);
    expect(assistantRequestSchema.safeParse(ask("   ")).success).toBe(false);
    expect(assistantRequestSchema.safeParse(ask("x".repeat(ASSISTANT_LIMITS.questionChars + 1))).success).toBe(false);
    expect(assistantRequestSchema.safeParse({ ...ask("Hi"), conversationId: "short" }).success).toBe(false);
    expect(assistantRequestSchema.safeParse({ ...ask("Hi"), page: "https://elsewhere.example" }).success).toBe(false);
  });
});

// ─── The prompt ───────────────────────────────────────────────────────────────

describe("systemPrompt", () => {
  const now = new Date("2026-11-30T02:00:00Z");

  it("carries the facts, the owner and today's Manila date", () => {
    const prompt = systemPrompt(builtInSite.assistant, "FACT: Ryan ships in small releases.", "John Ryan Briz", now);
    expect(prompt).toContain("FACT: Ryan ships in small releases.");
    expect(prompt).toContain("John Ryan Briz");
    expect(prompt).toContain("2026");
    expect(prompt).toContain("never quote one");
  });

  it("adds the owner's notes only when there are some", () => {
    const without = systemPrompt({ ...builtInSite.assistant, notes: "  " }, "facts", "Ryan", now);
    expect(without).not.toContain("Notes from Ryan");
    const withNotes = systemPrompt({ ...builtInSite.assistant, notes: "Booked until March." }, "facts", "Ryan", now);
    expect(withNotes).toContain("Notes from Ryan");
    expect(withNotes).toContain("Booked until March.");
  });
});

describe("promptMessages", () => {
  it("sends the system prompt first, then only the last few messages", () => {
    const history = Array.from({ length: 15 }, (_, i) => ({ role: i % 2 === 0 ? ("user" as const) : ("assistant" as const), content: `message ${i}` }));
    const messages = promptMessages(builtInSite.assistant, "facts", "Ryan", history, new Date());
    expect(messages[0].role).toBe("system");
    expect(messages).toHaveLength(1 + ASSISTANT_LIMITS.historyMessages + 1);
    expect(messages.at(-1)?.content).toBe("message 14");
  });

  it("redacts the visitor's messages and trims long answers", () => {
    const messages = promptMessages(
      builtInSite.assistant,
      "facts",
      "Ryan",
      [
        { role: "user", content: "I'm at juan@example.com" },
        { role: "assistant", content: "y".repeat(5000) },
        { role: "user", content: "Call 0917 123 4567" },
      ],
      new Date()
    );
    expect(messages[1].content).toBe("I'm at [email]");
    expect(messages[2].content).toHaveLength(ASSISTANT_LIMITS.historyAnswerChars);
    expect(messages[3].content).toBe("Call [phone]");
  });
});

// ─── Answering ────────────────────────────────────────────────────────────────

describe("startAnswer", () => {
  it("sends the widget to its saved answers when it may not use the AI", async () => {
    vi.mocked(getSiteSettings).mockResolvedValue(settingsWith({}, { assistant: false }));
    expect(await faqReason(startAnswer(ask("Hi"), { signal, ipHash: "ip" }))).toBe("off");

    vi.mocked(getSiteSettings).mockResolvedValue(settingsWith({ mode: "faq" }));
    expect(await faqReason(startAnswer(ask("Hi"), { signal, ipHash: "ip" }))).toBe("faq");

    vi.mocked(getSiteSettings).mockResolvedValue(settingsWith());
    vi.mocked(isAssistantConnected).mockReturnValue(false);
    expect(await faqReason(startAnswer(ask("Hi"), { signal, ipHash: "ip" }))).toBe("unconfigured");
    expect(streamChat).not.toHaveBeenCalled();
  });

  it("streams the answer and counts it", async () => {
    const now = new Date("2026-06-01T04:00:00Z");
    vi.mocked(streamChat).mockReturnValue(answerParts("Ryan builds ", "products."));

    const { stream, conversationId } = await startAnswer(ask("What does Ryan do?"), { signal, ipHash: "ip", now });
    expect(conversationId).toBeNull(); // not kept in these settings
    expect(await readAll(stream)).toBe("Ryan builds products.");
    expect(await answersToday(now)).toBe(1);

    // The question went out redacted, with the system prompt first.
    const sent = vi.mocked(streamChat).mock.calls[0][0];
    expect(sent.messages[0].role).toBe("system");
    expect(sent.model).toBe(builtInSite.assistant.model);
  });

  it("stops at the day's cap", async () => {
    const now = new Date("2026-06-02T04:00:00Z");
    vi.mocked(getSiteSettings).mockResolvedValue(settingsWith({ dailyCap: 2 }));
    await recordUsage({ answers: 2 }, now);
    expect(await faqReason(startAnswer(ask("Hi"), { signal, ipHash: "ip", now }))).toBe("capped");
    expect(streamChat).not.toHaveBeenCalled();
  });

  it("explains a provider that failed before answering", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(streamChat).mockImplementation(async function* () {
      yield* []; // fails before its first part
      throw new ChatProviderError("Groq answered 503", 503, true);
    });
    expect(await faqReason(startAnswer(ask("Hi"), { signal, ipHash: "ip" }))).toBe("unavailable");
  });

  it("asks for a fresh chat when the conversation is too long", async () => {
    const long = Array.from({ length: ASSISTANT_LIMITS.conversationMessages + 1 }, (_, i) => ({
      role: i % 2 === 0 ? ("user" as const) : ("assistant" as const),
      content: "hi",
    }));
    const error = await startAnswer({ messages: long }, { signal, ipHash: "ip" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpError);
    expect((error as HttpError).status).toBe(429);
  });
});
