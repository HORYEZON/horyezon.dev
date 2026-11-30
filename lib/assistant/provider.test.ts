import { afterEach, describe, expect, it, vi } from "vitest";
import { ChatProviderError, createThinkFilter, sseData, streamChat, type ChatProvider, type StreamPart } from "./provider";
import { redactPersonalDetails } from "./redact";

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** A body that arrives in awkward pieces, like a real network stream. */
function streamOf(text: string, pieceSize = 7): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(text);
  let offset = 0;
  return new ReadableStream({
    pull(controller) {
      if (offset >= bytes.length) return controller.close();
      controller.enqueue(bytes.slice(offset, offset + pieceSize));
      offset += pieceSize;
    },
  });
}

/** An OpenAI-style streamed answer: one SSE event per content piece. */
function sseAnswer(pieces: string[], usage?: { prompt_tokens: number; completion_tokens: number }): string {
  const events = pieces.map((content) => `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`);
  if (usage) events.push(`data: ${JSON.stringify({ choices: [], usage })}\n\n`);
  return events.join("") + "data: [DONE]\n\n";
}

const sseResponse = (body: string) => new Response(streamOf(body), { status: 200, headers: { "content-type": "text/event-stream" } });
const errorResponse = (status: number, message: string) => Response.json({ error: { message } }, { status });

async function collect(parts: AsyncGenerator<StreamPart>): Promise<StreamPart[]> {
  const out: StreamPart[] = [];
  for await (const part of parts) out.push(part);
  return out;
}

const textOf = (parts: StreamPart[]) => parts.map((p) => ("text" in p ? p.text : "")).join("");

const GROQ: ChatProvider = { label: "Groq", baseUrl: "https://api.groq.com/openai/v1", apiKey: "test-key", model: null, fallback: false };
const OPENROUTER: ChatProvider = { label: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1", apiKey: "test-key-2", model: "meta-llama/llama-3.3-70b-instruct", fallback: true };

const request = { model: "openai/gpt-oss-20b", messages: [{ role: "user" as const, content: "What does Ryan build?" }], maxTokens: 100 };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// ─── Redaction ────────────────────────────────────────────────────────────────

describe("redactPersonalDetails", () => {
  it("replaces emails", () => {
    expect(redactPersonalDetails("write to juan.dela-cruz@example.com.ph please")).toBe("write to [email] please");
  });

  it("replaces phone numbers in the usual Philippine shapes", () => {
    expect(redactPersonalDetails("call 09171234567")).toBe("call [phone]");
    expect(redactPersonalDetails("call 0917 123 4567")).toBe("call [phone]");
    expect(redactPersonalDetails("call +63 917 123 4567")).toBe("call [phone]");
  });

  it("replaces card-like numbers", () => {
    expect(redactPersonalDetails("card 4111 1111 1111 1111")).toBe("card [number]");
  });

  it("keeps prices, dates, versions and counts", () => {
    const text = "₱1,499 on 2026-10-06 for v6.91, 120 users";
    expect(redactPersonalDetails(text)).toBe(text);
  });
});

// ─── Streaming pieces ─────────────────────────────────────────────────────────

describe("createThinkFilter", () => {
  it("drops <think> blocks, even with the tags split across chunks", () => {
    const filter = createThinkFilter();
    const out = ["Sure. <thi", "nk>planning the ans", "wer</th", "ink>Hello", " there"].map((chunk) => filter.push(chunk)).join("") + filter.flush();
    expect(out).toBe("Sure. Hello there");
  });

  it("holds back a possible tag start, then lets it through when it isn't one", () => {
    const filter = createThinkFilter();
    expect(filter.push("a <")).toBe("a ");
    expect(filter.push("b")).toBe("<b");
    expect(filter.push("x <thin")).toBe("x ");
    expect(filter.flush()).toBe("<thin");
  });

  it("drops an unfinished thought at the end", () => {
    const filter = createThinkFilter();
    expect(filter.push("<think>still going")).toBe("");
    expect(filter.flush()).toBe("");
  });
});

describe("sseData", () => {
  it("yields each data payload, across piece boundaries and CRLF line ends", async () => {
    const body = streamOf('data: {"a":1}\r\n\r\n: a comment\n\ndata: {"b":2}\n\ndata: [DONE]', 3);
    const out: string[] = [];
    for await (const data of sseData(body)) out.push(data);
    expect(out).toEqual(['{"a":1}', '{"b":2}', "[DONE]"]);
  });
});

// ─── streamChat ───────────────────────────────────────────────────────────────

describe("streamChat", () => {
  it("streams the answer, without thinking, then the usage", async () => {
    const fetchMock = vi.fn().mockResolvedValue(sseResponse(sseAnswer(["<think>hmm</think>\n\n", "Ryan builds ", "products."], { prompt_tokens: 50, completion_tokens: 9 })));
    vi.stubGlobal("fetch", fetchMock);

    const parts = await collect(streamChat(request, [GROQ]));
    expect(parts[0]).toEqual({ provider: "Groq" });
    expect(textOf(parts)).toBe("Ryan builds products.");
    expect(parts.at(-1)).toEqual({ usage: { promptTokens: 50, completionTokens: 9 } });

    // Groq's documented extras for GPT-OSS: low effort, no reasoning in the stream.
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body).toMatchObject({ model: "openai/gpt-oss-20b", stream: true, reasoning_effort: "low", include_reasoning: false, stream_options: { include_usage: true } });
  });

  it("tries the fallback when the first provider is busy, with the fallback's own model", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(errorResponse(429, "rate limited"))
      .mockResolvedValueOnce(sseResponse(sseAnswer(["From the fallback."])));
    vi.stubGlobal("fetch", fetchMock);

    const parts = await collect(streamChat(request, [GROQ, OPENROUTER]));
    expect(parts[0]).toEqual({ provider: "OpenRouter" });
    expect(textOf(parts)).toBe("From the fallback.");
    const fallbackBody = JSON.parse(fetchMock.mock.calls[1][1].body as string);
    expect(fallbackBody.model).toBe(OPENROUTER.model);
    expect(fallbackBody.reasoning_effort).toBeUndefined(); // Groq-only extra
  });

  it("doesn't try the fallback for a request the provider rejected (400)", async () => {
    const fetchMock = vi.fn().mockResolvedValue(errorResponse(400, "model not found"));
    vi.stubGlobal("fetch", fetchMock);

    await expect(collect(streamChat(request, [GROQ, OPENROUTER]))).rejects.toThrow("Groq answered 400: model not found");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("never stitches a second answer onto one that already started", async () => {
    const broken = sseAnswer(["Ryan builds "]).replace("data: [DONE]\n\n", `data: ${JSON.stringify({ error: { message: "overloaded" } })}\n\n`);
    const fetchMock = vi.fn().mockResolvedValue(sseResponse(broken));
    vi.stubGlobal("fetch", fetchMock);

    const seen: StreamPart[] = [];
    const run = async () => {
      for await (const part of streamChat(request, [GROQ, OPENROUTER])) seen.push(part);
    };
    await expect(run()).rejects.toBeInstanceOf(ChatProviderError);
    expect(textOf(seen)).toBe("Ryan builds ");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails clearly with no provider configured", async () => {
    await expect(collect(streamChat(request, []))).rejects.toThrow("No AI provider is configured.");
  });
});
