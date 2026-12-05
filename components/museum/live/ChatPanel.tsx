/**
 * components/museum/live/ChatPanel.tsx — the Museum Room's chat.
 *
 * Ported from kalamari.arts (gallery/museum/components/live/ChatPanel.tsx) in
 * this room's look. T (or the Chat button on a phone) opens it; Enter sends;
 * Esc closes, and the visitor clicks the room to look around again. Closed,
 * the last few lines still float in the corner for a few seconds, the way
 * Roblox's chat does. Every line has Mute (hides that visitor's lines on this
 * device, for this visit) and Report (sent to the site with the live server's
 * signature, so it can only quote what was really said; it lands in
 * Admin → Messages). Blocked words arrive already hidden as #s: the filter
 * runs on the server.
 *
 * Drawn inside the room's frame, so it shows in full screen and turns with
 * the room in landscape mode.
 */
"use client";

import { Flag, Loader2, MessageCircle, Send, VolumeX, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { LiveClient } from "@/lib/museum/live/client";
import { CHAT_MAX, type ChatLine } from "@/lib/museum/live/protocol";
import { REPORT_REASONS, type ReportReason } from "@/lib/museum/live/reports";
import { cn } from "@/lib/utils";

const TICKER_MS = 12000;

export function noticeText(kind: string, wait?: number): string | null {
  switch (kind) {
    case "slow":
      return `Slow down a little: you can send again in ${wait ?? 2} second${wait === 1 ? "" : "s"}.`;
    case "repeat":
      return "You just said that.";
    case "chat-off":
      return "The host turned the chat off.";
    case "chat-on":
      return "The chat is back on.";
    case "cleared":
      return "The host cleared the chat.";
    default:
      return null;
  }
}

export default function ChatPanel({ client, open, onClose, roomName }: { client: LiveClient; open: boolean; onClose: () => void; roomName: string }) {
  const snapshot = useSyncExternalStore(client.subscribe, client.getSnapshot, client.getSnapshot);
  const [text, setText] = useState("");
  const [reporting, setReporting] = useState<string | null>(null);
  const [sendingReport, setSendingReport] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [flash, setFlash] = useState<{ text: string; tone: "ok" | "error" } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  // Focus the box when the panel opens (after T, so the key itself has passed).
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => input.current?.focus(), 30);
    return () => window.clearTimeout(timer);
  }, [open]);

  // The newest line in view.
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [snapshot.chat.length, open]);

  // Closed, the floating lines fade as they age.
  useEffect(() => {
    if (open) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [open]);

  // The panel's own short feedback (a report sent, a mute, an error), in its status bar.
  useEffect(() => {
    if (!flash) return;
    const timer = window.setTimeout(() => setFlash(null), 4000);
    return () => window.clearTimeout(timer);
  }, [flash]);

  const notice = snapshot.notice ? noticeText(snapshot.notice.kind, snapshot.notice.wait) : null;
  useEffect(() => {
    if (!snapshot.notice) return;
    const timer = window.setTimeout(() => client.clearNotice(), 5000);
    return () => window.clearTimeout(timer);
  }, [client, snapshot.notice]);

  if (!snapshot.flags.chat) return null;

  function send() {
    const value = text.trim();
    if (!value) {
      onClose();
      return;
    }
    if (client.sendChat(value)) setText("");
  }

  async function report(line: ChatLine, reason: ReportReason) {
    setSendingReport(true);
    try {
      const response = await fetch("/api/museum-live/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ line, reason, room: roomName }),
      });
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error);
      setFlash({ text: "Thanks. The host will see it.", tone: "ok" });
      setReporting(null);
    } catch (error) {
      setFlash({ text: error instanceof Error && error.message ? error.message : "Couldn't send the report.", tone: "error" });
    } finally {
      setSendingReport(false);
    }
  }

  if (!open) {
    const recent = snapshot.chat.filter((line) => now - line.at < TICKER_MS).slice(-3);
    if (recent.length === 0) return null;
    return (
      <div className="pointer-events-none absolute left-3 top-14 z-20 w-[min(320px,calc(100%-1.5rem))] space-y-1" aria-hidden="true">
        {recent.map((line) => (
          <p
            key={line.mid}
            className="rounded-lg bg-black/55 px-2.5 py-1 text-xs text-white backdrop-blur-sm transition-opacity duration-1000"
            style={{ opacity: now - line.at > TICKER_MS - 3000 ? 0.35 : 1 }}
          >
            <strong style={{ color: line.tag }}>{line.name}:</strong> {line.text}
          </p>
        ))}
      </div>
    );
  }

  return (
    <section
      aria-label="Chat"
      className="absolute left-3 top-14 z-30 flex max-h-[min(60%,440px)] w-[min(340px,calc(100%-1.5rem))] flex-col overflow-hidden rounded-2xl border border-white/10 bg-black/75 text-white shadow-2xl backdrop-blur-md"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <header className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
        <MessageCircle size={14} className="text-white/70" aria-hidden="true" />
        <p className="flex-1 text-xs font-medium">Chat · {snapshot.count} here</p>
        <button type="button" onClick={onClose} aria-label="Close chat" className="inline-flex size-8 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white">
          <X size={14} />
        </button>
      </header>

      <div ref={list} className="min-h-[72px] flex-1 space-y-1.5 overflow-y-auto px-3 py-2">
        <p className="text-[11px] text-white/60">Everyone in the room sees your name, your character and what you type here. Chat isn&apos;t saved. Be kind!</p>
        {snapshot.chat.map((line) => {
          const mine = line.id === snapshot.you;
          return (
            <div key={line.mid} className="group">
              <p className="break-words text-sm leading-snug">
                <strong style={{ color: line.tag }}>{line.name}</strong>
                <span className="text-white/90">: {line.text}</span>
                {!mine ? (
                  <span className="ml-1.5 inline-flex translate-y-0.5 gap-0.5 opacity-70 transition-opacity group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => {
                        client.mute(line.id);
                        setFlash({ text: `${line.name} is muted for this visit.`, tone: "ok" });
                      }}
                      className="inline-flex size-6 items-center justify-center rounded text-white/70 hover:bg-white/10 hover:text-white"
                      aria-label={`Mute ${line.name}`}
                      title="Mute"
                    >
                      <VolumeX size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setReporting(reporting === line.mid ? null : line.mid)}
                      className="inline-flex size-6 items-center justify-center rounded text-white/70 hover:bg-white/10 hover:text-white"
                      aria-label={`Report this message from ${line.name}`}
                      title="Report"
                      aria-expanded={reporting === line.mid}
                    >
                      <Flag size={12} />
                    </button>
                  </span>
                ) : null}
              </p>
              {reporting === line.mid ? (
                <div className="mt-1 flex flex-wrap items-center gap-1 rounded-lg bg-white/5 p-1.5" role="group" aria-label="Why are you reporting it?">
                  {(Object.keys(REPORT_REASONS) as ReportReason[]).map((reason) => (
                    <button
                      key={reason}
                      type="button"
                      disabled={sendingReport}
                      onClick={() => void report(line, reason)}
                      className="min-h-7 rounded-full border border-white/15 px-2.5 py-1 text-[11px] text-white/85 hover:bg-white/10 disabled:opacity-50"
                    >
                      {REPORT_REASONS[reason]}
                    </button>
                  ))}
                  {sendingReport ? <Loader2 size={12} className="animate-spin text-white/60" aria-label="Sending" /> : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {flash ? (
        <p role="status" className={cn("border-t border-white/10 px-3 py-1.5 text-[11px]", flash.tone === "ok" ? "bg-emerald-400/10 text-emerald-200" : "bg-red-400/10 text-red-200")}>
          {flash.text}
        </p>
      ) : notice ? (
        <p role="status" className="border-t border-white/10 bg-amber-400/10 px-3 py-1.5 text-[11px] text-amber-200">
          {notice}
        </p>
      ) : null}

      <form
        className="flex items-center gap-2 border-t border-white/10 p-2"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <input
          ref={input}
          type="text"
          value={text}
          maxLength={CHAT_MAX}
          onChange={(e) => setText(e.target.value)}
          placeholder={snapshot.status === "live" ? "Say something…" : "Connecting…"}
          disabled={snapshot.status !== "live"}
          aria-label="Chat message"
          enterKeyHint="send"
          autoComplete="off"
          // 16px on phones: iOS zooms into smaller text when a field is tapped.
          className="min-w-0 flex-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-base text-white placeholder:text-white/40 focus:border-white/40 focus:outline-none disabled:opacity-50 sm:text-sm"
        />
        <button type="submit" disabled={snapshot.status !== "live" || !text.trim()} aria-label="Send" className="inline-flex size-9 items-center justify-center rounded-xl bg-white text-black hover:bg-white/85 disabled:opacity-40">
          <Send size={15} />
        </button>
      </form>
    </section>
  );
}
