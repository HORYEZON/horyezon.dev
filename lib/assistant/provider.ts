/**
 * lib/assistant/provider.ts — one client for any OpenAI-compatible Chat
 * Completions API, written with fetch (no SDK pins the site to a provider).
 *
 * Ported from KStudio (lib/chatbot/provider.ts), trimmed to what Ask Ryan
 * uses. Groq is the default; AI_BASE_URL points it at Cloudflare Workers AI,
 * OpenRouter, OpenAI or a local Ollama instead.
 *
 * An optional fallback provider (AI_FALLBACK_*) is tried when the first one
 * is busy (429), failing (5xx), slow or unreachable, but only before any text
 * has streamed, so a visitor never sees two answers stitched together.
 *
 * Only the answer reaches the caller: reasoning models' thinking (Groq's
 * `reasoning` field, `<think>` blocks from others) is asked to stay out
 * where the provider supports that, and dropped here where it doesn't.
 */
import "server-only";
import { env } from "@/lib/env";

export type ChatProvider = { label: string; baseUrl: string; apiKey: string; model: string | null; fallback: boolean };
export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
export type ChatUsage = { promptTokens: number; completionTokens: number };

export type ChatRequest = {
  model: string;
  messages: ChatMessage[];
  maxTokens: number;
  temperature?: number;
  /** For reasoning models that take an effort (Groq's GPT-OSS). */
  reasoning?: "low" | "medium" | "high";
  /** The caller's own cancel (a visitor closing the chat). Never retried. */
  signal?: AbortSignal;
  timeoutMs?: number;
};

export class ChatProviderError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
    /** Worth trying the fallback: busy, failing, slow or unreachable. */
    readonly retryable: boolean
  ) {
    super(message);
    this.name = "ChatProviderError";
  }
}

function providerLabel(baseUrl: string): string {
  try {
    const host = new URL(baseUrl).hostname;
    if (host === "api.groq.com") return "Groq";
    if (host === "api.cloudflare.com") return "Cloudflare Workers AI";
    if (host === "openrouter.ai") return "OpenRouter";
    if (host === "api.openai.com") return "OpenAI";
    return host;
  } catch {
    return baseUrl;
  }
}

/** The configured providers, primary first. Empty without an API key. */
export function chatProviders(): ChatProvider[] {
  if (!env.ai.apiKey) return [];
  const providers: ChatProvider[] = [{ label: providerLabel(env.ai.baseUrl), baseUrl: env.ai.baseUrl, apiKey: env.ai.apiKey, model: null, fallback: false }];
  const { apiKey, baseUrl, model } = env.ai.fallback;
  if (apiKey && baseUrl && model) providers.push({ label: providerLabel(baseUrl), baseUrl, apiKey, model, fallback: true });
  return providers;
}

export const isAssistantConnected = () => chatProviders().length > 0;

/**
 * Per-provider extras. Unknown parameters make some OpenAI-compatible APIs
 * answer 400, so these go only where they're documented
 * (console.groq.com/docs/reasoning).
 */
function providerExtras(provider: ChatProvider, model: string, request: ChatRequest, stream: boolean): Record<string, unknown> {
  const extras: Record<string, unknown> = {};
  const groq = provider.label === "Groq";
  if (stream && (groq || provider.label === "OpenRouter" || provider.label === "OpenAI")) extras.stream_options = { include_usage: true };
  if (groq && /gpt-oss/i.test(model)) {
    extras.reasoning_effort = request.reasoning ?? "low";
    extras.include_reasoning = false;
  } else if (groq && /qwen/i.test(model)) {
    extras.reasoning_format = "hidden";
  }
  return extras;
}

const RETRYABLE = new Set([408, 409, 425, 429, 500, 502, 503, 504, 520, 522, 524, 529]);

async function post(provider: ChatProvider, request: ChatRequest, stream: boolean): Promise<Response> {
  const model = provider.model ?? request.model;
  const timeout = AbortSignal.timeout(request.timeoutMs ?? 45_000);
  const signal = request.signal ? AbortSignal.any([request.signal, timeout]) : timeout;
  try {
    const response = await fetch(`${provider.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${provider.apiKey}` },
      body: JSON.stringify({
        model,
        messages: request.messages,
        max_tokens: request.maxTokens,
        temperature: request.temperature ?? 0.3,
        stream,
        ...providerExtras(provider, model, request, stream),
      }),
      signal,
      cache: "no-store",
    });
    if (!response.ok) {
      let detail = "";
      try {
        const body = (await response.json()) as { error?: { message?: string } | string };
        detail = typeof body.error === "string" ? body.error : (body.error?.message ?? "");
      } catch {
        // Not JSON; the status says enough.
      }
      throw new ChatProviderError(`${provider.label} answered ${response.status}${detail ? `: ${detail}` : ""}`, response.status, RETRYABLE.has(response.status));
    }
    return response;
  } catch (error) {
    if (error instanceof ChatProviderError || request.signal?.aborted) throw error;
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    throw new ChatProviderError(`${provider.label} ${timedOut ? "took too long" : "couldn't be reached"}`, null, true);
  }
}

// ── Reasoning that slips into the answer ─────────────────────────────────────

/** The longest end of `text` that could be the start of `tag` (a tag split across chunks). */
function partialTag(text: string, tag: string): string {
  for (let size = Math.min(tag.length - 1, text.length); size > 0; size -= 1) {
    if (tag.startsWith(text.slice(-size))) return text.slice(-size);
  }
  return "";
}

/** Drops `<think>…</think>` from streamed text, even when a tag is split across chunks. */
export function createThinkFilter() {
  let thinking = false;
  let carry = "";
  return {
    push(chunk: string): string {
      let text = carry + chunk;
      carry = "";
      let out = "";
      while (text) {
        if (thinking) {
          const end = text.indexOf("</think>");
          if (end === -1) {
            carry = partialTag(text, "</think>");
            return out;
          }
          text = text.slice(end + "</think>".length);
          thinking = false;
        } else {
          const start = text.indexOf("<think>");
          if (start === -1) {
            carry = partialTag(text, "<think>");
            return out + text.slice(0, text.length - carry.length);
          }
          out += text.slice(0, start);
          text = text.slice(start + "<think>".length);
          thinking = true;
        }
      }
      return out;
    },
    flush(): string {
      const rest = thinking ? "" : carry;
      carry = "";
      return rest;
    },
  };
}

/** The `data:` payloads of a server-sent-events body, as they arrive. */
export async function* sseData(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      let newline = buffer.indexOf("\n");
      while (newline !== -1) {
        const line = buffer.slice(0, newline).replace(/\r$/, "");
        buffer = buffer.slice(newline + 1);
        if (line.startsWith("data:")) yield line.slice(5).trim();
        newline = buffer.indexOf("\n");
      }
      if (done) {
        const last = buffer.replace(/\r$/, "");
        if (last.startsWith("data:")) yield last.slice(5).trim();
        return;
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export type StreamPart = { text: string } | { usage: ChatUsage } | { provider: string };

type StreamChunk = {
  choices?: { delta?: { content?: string | null } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number } | null;
  x_groq?: { usage?: { prompt_tokens?: number; completion_tokens?: number } };
  error?: { message?: string } | string;
};

/**
 * Streams an answer: `{ provider }` once a provider accepted the request,
 * then `{ text }` pieces, and `{ usage }` when the provider reports it.
 * Throws ChatProviderError when every provider failed before any text.
 */
export async function* streamChat(request: ChatRequest, providers: ChatProvider[] = chatProviders()): AsyncGenerator<StreamPart> {
  if (providers.length === 0) throw new ChatProviderError("No AI provider is configured.", null, false);
  let lastError: unknown = null;
  for (const [index, provider] of providers.entries()) {
    let started = false;
    try {
      const response = await post(provider, request, true);
      if (!response.body) throw new ChatProviderError(`${provider.label} sent no answer`, response.status, true);
      yield { provider: provider.label };
      const think = createThinkFilter();
      let usage: ChatUsage | null = null;
      for await (const data of sseData(response.body)) {
        if (data === "[DONE]") break;
        let chunk: StreamChunk;
        try {
          chunk = JSON.parse(data) as StreamChunk;
        } catch {
          continue;
        }
        if (chunk.error) {
          const message = typeof chunk.error === "string" ? chunk.error : (chunk.error.message ?? "error");
          throw new ChatProviderError(`${provider.label}: ${message}`, null, true);
        }
        const reported = chunk.usage ?? chunk.x_groq?.usage;
        if (reported) usage = { promptTokens: reported.prompt_tokens ?? 0, completionTokens: reported.completion_tokens ?? 0 };
        let text = think.push(chunk.choices?.[0]?.delta?.content ?? "");
        // The answer starts at its first word, not at blank lines after the thinking.
        if (!started) text = text.trimStart();
        if (text) {
          started = true;
          yield { text };
        }
      }
      const rest = think.flush();
      if (rest && (started || rest.trim())) yield { text: started ? rest : rest.trimStart() };
      if (usage) yield { usage };
      return;
    } catch (error) {
      // Text already shown can't be taken back, and a visitor who hung up
      // doesn't want another provider's answer either.
      if (started || !(error instanceof ChatProviderError) || !error.retryable) throw error;
      console.error(`[assistant] ${error.message}${index < providers.length - 1 ? "; trying the fallback" : ""}`);
      lastError = error;
    }
  }
  throw lastError;
}

/** Admin → Ask Ryan's "Test the connection": a tiny real request, timed. */
export async function testConnection(model: string): Promise<{ ok: boolean; ms: number; provider?: string; reply?: string; error?: string }> {
  const started = Date.now();
  try {
    let reply = "";
    let provider: string | undefined;
    for await (const part of streamChat({ model, messages: [{ role: "user", content: "Reply with just the word: ready" }], maxTokens: 300, timeoutMs: 20_000 })) {
      if ("text" in part) reply += part.text;
      if ("provider" in part) provider = part.provider;
    }
    return { ok: true, ms: Date.now() - started, provider, reply: reply.trim().slice(0, 80) };
  } catch (error) {
    return { ok: false, ms: Date.now() - started, error: error instanceof Error ? error.message : String(error) };
  }
}
