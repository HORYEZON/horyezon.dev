/**
 * components/admin/WordListField.tsx — a list of words as chips, for
 * Admin → Multiplayer → Filter words.
 *
 * Ported from kalamari.arts (admin/multiplayer/WordListField.tsx) in this
 * admin's look. Type a word or phrase and press Enter or a comma; paste a
 * whole list ("one, two" or one per line) to add it all; × or Backspace
 * removes.
 */
"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { LIVE_WORDS_MAX, LIVE_WORD_MAX_LENGTH, cleanWordList, splitWords } from "@/lib/museum/live/config";
import { cn } from "@/lib/utils";

export function WordListField({
  id,
  label,
  hint,
  words,
  onChange,
  placeholder,
  disabled,
  tone = "block",
}: {
  id: string;
  label: string;
  hint: string;
  words: string[];
  onChange: (words: string[]) => void;
  placeholder: string;
  disabled?: boolean;
  /** Red chips for blocked words, green for always-allowed ones. */
  tone?: "block" | "allow";
}) {
  const [text, setText] = useState("");

  function add(raw: string) {
    const parts = splitWords(raw);
    if (parts.length === 0) return;
    onChange(cleanWordList([...words, ...parts]));
    setText("");
  }

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <span className="font-mono text-[11px] text-subtle">
          {words.length} / {LIVE_WORDS_MAX}
          {words.length > 0 && !disabled ? (
            <button type="button" onClick={() => onChange([])} className="ml-2 underline hover:text-fg">
              Clear all
            </button>
          ) : null}
        </span>
      </div>
      <div className="admin-input flex min-h-[44px] flex-wrap items-center gap-1.5 px-2 py-2">
        {words.map((word) => (
          <span
            key={word}
            className={cn(
              "inline-flex items-center gap-1 rounded-md border py-0.5 pl-2 pr-0.5 text-xs font-medium",
              tone === "block" ? "border-down/30 bg-down/10 text-down" : "border-ok/30 bg-ok/10 text-ok"
            )}
          >
            {word}
            <button type="button" disabled={disabled} onClick={() => onChange(words.filter((w) => w !== word))} className="inline-flex size-5 items-center justify-center rounded hover:bg-fg/10" aria-label={`Remove “${word}”`}>
              <X size={12} />
            </button>
          </span>
        ))}
        <input
          id={id}
          type="text"
          value={text}
          disabled={disabled}
          maxLength={LIVE_WORD_MAX_LENGTH * 20}
          onChange={(e) => {
            const value = e.target.value;
            if (/[,\n;]/.test(value)) add(value);
            else setText(value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add(text);
            } else if (e.key === "Backspace" && text === "" && words.length > 0) {
              onChange(words.slice(0, -1));
            }
          }}
          onBlur={() => add(text)}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData("text");
            if (/[,\n;]/.test(pasted)) {
              e.preventDefault();
              add(`${text}${pasted}`);
            }
          }}
          placeholder={words.length === 0 ? placeholder : "Add another…"}
          className="min-w-[140px] flex-1 bg-transparent px-1.5 py-1 text-sm text-fg outline-none placeholder:text-subtle"
        />
      </div>
      <p className="mt-1.5 text-xs text-subtle">{hint}</p>
    </div>
  );
}
