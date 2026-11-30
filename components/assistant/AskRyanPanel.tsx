/**
 * components/assistant/AskRyanPanel.tsx — the chat itself.
 *
 * Ported in spirit from KStudio's Docent widget (components/marketing/
 * FaqChatbox.tsx):
 *   - saved questions answer instantly, without the AI;
 *   - typed questions stream from /api/assistant;
 *   - a 503 { mode: "faq" } (switched off, capped, no AI key) switches the
 *     panel to its saved answers and says why; a provider that's merely down
 *     ("unavailable") leaves typing on, so the visitor can try again;
 *   - the conversation survives moving between pages (sessionStorage);
 *   - answers render as text with Markdown, and only this site's paths become
 *     links (components/ui/Markdown, chat mode).
 *
 * Loaded only in the browser (AskRyanLauncher imports it with ssr: false), so
 * reading sessionStorage and matchMedia while setting up state is safe.
 *
 * A floating panel on wide screens; full screen (and the page locked behind
 * it, house rule) on a phone.
 */
"use client";

import { ArrowUp, RotateCcw, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Markdown } from "@/components/ui/Markdown";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";
import type { AssistantWidget } from "@/lib/assistant/widget";
import { cn } from "@/lib/utils";

type Message = { role: "user" | "assistant"; content: string; notice?: boolean };
type Stored = { messages: Message[]; conversationId: string | null; mode: "ai" | "faq" };

const STORAGE_KEY = "ask-ryan";
// Same limit as the server (ASSISTANT_LIMITS.questionChars).
const MAX_QUESTION = 500;

function loadStored(): Stored | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Stored) : null;
  } catch {
    return null;
  }
}

type PanelProps = { widget: AssistantWidget; open: boolean; onClose: () => void };

export default function AskRyanPanel({ widget, open, onClose }: PanelProps) {
  // Pick up where this tab left off (another page, or a reload).
  const [stored] = useState(loadStored);
  const [messages, setMessages] = useState<Message[]>(stored?.messages ?? []);
  const [conversationId, setConversationId] = useState<string | null>(stored?.conversationId ?? null);
  const [mode, setMode] = useState<"ai" | "faq">(widget.mode === "ai" ? (stored?.mode ?? "ai") : "faq");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [phone] = useState(() => window.matchMedia("(max-width: 640px)").matches);
  const thread = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abort = useRef<AbortController | null>(null);

  useLockBodyScroll(open && phone);

  // Full screen on a phone covers the page, so a link followed from an answer
  // closes the panel to show where it went.
  const pathname = usePathname();
  const shownOn = useRef(pathname);
  useEffect(() => {
    if (pathname === shownOn.current) return;
    shownOn.current = pathname;
    if (phone) onClose();
  }, [pathname, phone, onClose]);

  // Remember the chat, and keep the newest message in view.
  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ messages, conversationId, mode } satisfies Stored));
    } catch {
      // Private mode or full storage: the chat just won't survive a reload.
    }
    thread.current?.scrollTo({ top: thread.current.scrollHeight, behavior: "smooth" });
  }, [messages, conversationId, mode]);

  // Ready to type as soon as it opens.
  useEffect(() => {
    if (open) requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  function askSaved(question: string, answer: string) {
    setMessages((m) => [...m, { role: "user", content: question }, { role: "assistant", content: answer }]);
  }

  /** Swaps the last message (the answer being written) for a new version of it. */
  const replaceLast = (update: (current: Message) => Message) =>
    setMessages((m) => (m.length ? [...m.slice(0, -1), update(m[m.length - 1])] : m));

  async function ask(event?: React.FormEvent) {
    event?.preventDefault();
    const question = input.trim();
    if (!question || busy || mode !== "ai") return;
    // The conversation so far (minus our own notices) plus the new question.
    const history = [...messages.filter((m) => !m.notice), { role: "user" as const, content: question }];
    setMessages((m) => [...m, { role: "user", content: question }, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    abort.current = new AbortController();

    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history.map(({ role, content }) => ({ role, content })),
          conversationId: conversationId ?? undefined,
          page: location.pathname.slice(0, 200),
        }),
        signal: abort.current.signal,
      });

      if (!response.ok || !response.body) {
        const body = (await response.json().catch(() => ({}))) as { error?: string; mode?: string; reason?: string };
        if (body.mode === "faq" && body.reason !== "unavailable") setMode("faq");
        replaceLast(() => ({ role: "assistant", content: body.error ?? "I couldn't answer just now.", notice: true }));
        return;
      }

      const id = response.headers.get("x-assistant-conversation");
      if (id) setConversationId(id);
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { value, done } = await reader.read();
        const text = done ? decoder.decode() : decoder.decode(value, { stream: true });
        if (text) replaceLast((current) => ({ ...current, content: current.content + text }));
        if (done) break;
      }
    } catch (error) {
      if ((error as Error).name !== "AbortError") {
        replaceLast((current) =>
          current.content ? current : { role: "assistant", content: "You seem to be offline. Try again in a moment.", notice: true }
        );
      }
    } finally {
      setBusy(false);
      abort.current = null;
    }
  }

  function startOver() {
    abort.current?.abort();
    setMessages([]);
    setConversationId(null);
    setMode(widget.mode);
    inputRef.current?.focus();
  }

  if (!open) return null;
  const siteHost = window.location.host;

  return (
    <div
      role="dialog"
      aria-modal={phone ? "true" : undefined}
      aria-label={widget.name}
      className={cn(
        "fixed z-50 flex flex-col overflow-hidden border-line-strong bg-panel shadow-2xl",
        phone ? "inset-0" : "bottom-5 right-5 h-[min(36rem,calc(100dvh-2.5rem))] w-[24rem] rounded-2xl border"
      )}
    >
      <header className="flex items-center gap-2 border-b px-4 py-3">
        <Sparkles size={16} className="text-accent-text" aria-hidden="true" />
        <h2 className="text-sm font-semibold">{widget.name}</h2>
        <span className="ml-1 font-mono text-[10px] uppercase tracking-wider text-subtle">
          {mode === "ai" ? "AI · can be wrong" : "saved answers"}
        </span>
        <div className="ml-auto flex">
          {messages.length ? (
            <button
              type="button"
              onClick={startOver}
              aria-label="Start over"
              title="Start over"
              className="rounded-md p-2 text-muted hover:bg-raised hover:text-fg"
            >
              <RotateCcw size={15} aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close"
            className="rounded-md p-2 text-muted hover:bg-raised hover:text-fg"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* aria-busy: screen readers wait for the whole answer instead of reading every streamed piece. */}
      <div
        ref={thread}
        role="log"
        aria-live="polite"
        aria-busy={busy}
        className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 text-sm"
      >
        <div className="rounded-xl bg-raised/60 px-3.5 py-2.5 leading-relaxed text-fg/90">{widget.greeting}</div>

        {messages.map((message, i) =>
          message.role === "user" ? (
            <div key={i} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-xl bg-fg px-3.5 py-2 text-bg">
              {message.content}
            </div>
          ) : (
            <div
              key={i}
              className={cn("max-w-[92%] rounded-xl px-3.5 py-2.5", message.notice ? "border border-warn/40 bg-warn/10" : "bg-raised/60")}
            >
              {message.content ? (
                <Markdown source={message.content} mode="chat" siteHost={siteHost} className="space-y-2 text-sm text-fg/90" />
              ) : (
                <span className="inline-flex gap-1 py-1" role="status" aria-label={`${widget.name} is writing`}>
                  <span className="size-1.5 animate-bounce rounded-full bg-subtle" />
                  <span className="size-1.5 animate-bounce rounded-full bg-subtle [animation-delay:120ms]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-subtle [animation-delay:240ms]" />
                </span>
              )}
            </div>
          )
        )}

        {widget.questions.length ? (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {widget.questions.map((item) => (
              <button
                key={item.question}
                type="button"
                onClick={() => askSaved(item.question, item.answer)}
                className="rounded-full border px-3 py-1 text-left text-xs text-muted transition-colors hover:border-line-strong hover:text-fg"
              >
                {item.question}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {mode === "ai" ? (
        <form onSubmit={ask} className="border-t p-3">
          {/* Said until the first typed answer starts a kept conversation. */}
          {!conversationId && widget.keepNotice ? (
            <p className="mb-2 text-[11px] leading-snug text-subtle">{widget.keepNotice}</p>
          ) : null}
          <div className="flex items-end gap-2">
            <label htmlFor="ask-ryan-input" className="sr-only">
              Your question
            </label>
            <textarea
              id="ask-ryan-input"
              ref={inputRef}
              rows={1}
              value={input}
              maxLength={MAX_QUESTION}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                // Enter sends; Shift+Enter is a new line.
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void ask();
                }
              }}
              placeholder="Ask about the work, the stack, hiring…"
              // 16px on phones: iOS Safari zooms into any smaller field on focus.
              className="admin-input max-h-28 min-h-10 resize-none py-2.5 text-base sm:text-sm"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Send"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-fg text-bg disabled:opacity-40"
            >
              <ArrowUp size={17} aria-hidden="true" />
            </button>
          </div>
        </form>
      ) : (
        <p className="border-t px-4 py-3 text-xs text-subtle">
          Pick a question above, or send a message from the{" "}
          <Link href="/contact" className="text-accent-text underline">
            contact page
          </Link>
          .
        </p>
      )}
    </div>
  );
}
