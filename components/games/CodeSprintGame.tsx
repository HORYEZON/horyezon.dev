/**
 * components/games/CodeSprintGame.tsx — type the snippet.
 *
 * Keys go into a hidden textarea; the snippet above shows each character as
 * right (bright), wrong (red) or still to type (dim), with a caret. Tab
 * types the indentation the snippet expects; pasting is switched off. The
 * round ends when you've typed as many characters as the snippet has.
 */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { scoreSprint, snippetFor } from "@/lib/games/codesprint";
import { cn } from "@/lib/utils";

export function CodeSprintGame({ seed, onDone }: { seed: number; onDone: (typed: string) => void }) {
  const snippet = useMemo(() => snippetFor(seed), [seed]);
  const code = snippet.code;
  const [typed, setTyped] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const input = useRef<HTMLTextAreaElement>(null);
  const done = useRef(false);

  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);

  function update(next: string) {
    if (done.current) return;
    const value = next.slice(0, code.length);
    if (startedAt === null && value) setStartedAt(Date.now());
    setTyped(value);
    if (value.length >= code.length) {
      done.current = true;
      onDone(value);
    }
  }

  const seconds = startedAt ? (now - startedAt) / 1000 : 0;
  const live = scoreSprint(code, typed, Math.max(seconds, 1));

  return (
    <div>
      <div className="mb-3 flex items-center justify-between font-mono text-xs text-subtle">
        <span>{snippet.language}</span>
        <span>
          {startedAt ? `${live.wpm} wpm · ${Math.round(live.accuracy * 100)}%` : "start typing"} · {typed.length}/{code.length}
        </span>
      </div>
      <div className="relative cursor-text rounded-xl border bg-panel p-4" onClick={() => input.current?.focus()}>
        <pre className="whitespace-pre-wrap break-words font-mono text-[13px] leading-6 sm:text-sm" aria-label="Snippet to type">
          {code.split("").map((char, i) => {
            const state = i < typed.length ? (typed[i] === char ? "right" : "wrong") : i === typed.length ? "caret" : "todo";
            const shown = char === "\n" ? (state === "wrong" ? "↵\n" : "\n") : char === "\t" ? "→   " : char;
            return (
              <span
                key={i}
                className={cn(
                  state === "right" && "text-fg",
                  state === "wrong" && "rounded-sm bg-down/25 text-down",
                  state === "todo" && "text-subtle/70",
                  state === "caret" && "rounded-sm bg-accent/30 text-fg"
                )}
              >
                {shown}
              </span>
            );
          })}
        </pre>
        <textarea
          ref={input}
          value={typed}
          aria-label="Type the snippet here"
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onChange={(e) => update(e.target.value)}
          onPaste={(e) => e.preventDefault()}
          onDrop={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (e.key === "Tab") {
              e.preventDefault();
              // Tab types the indentation the snippet expects at this point.
              const expected = code[typed.length];
              update(typed + (expected === "\t" ? "\t" : code.slice(typed.length).startsWith("  ") ? "  " : " "));
            }
          }}
          className="absolute inset-0 resize-none opacity-0"
        />
      </div>
      <p className="mt-3 text-center text-xs text-subtle">Click the snippet if typing stops. Tab types indentation. Paste is off.</p>
    </div>
  );
}
