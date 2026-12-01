/**
 * components/games/PickStackGame.tsx — Pick the Stack.
 *
 * Five briefs. For each: pick one of four stacks, optionally say why (for
 * plus points, graded by the AI when the round is submitted), then lock it
 * in to see how every option fits the brief and why.
 */
"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { REASON_MAX, generatePickStack } from "@/lib/games/pickstack";
import { cn } from "@/lib/utils";

type Props = { seed: number; onDone: (answer: { picks: number[]; reasons: string[] }) => void };

const POINT_STYLE = ["border-down/50 text-down", "border-warn/50 text-warn", "border-accent/50 text-accent-text", "border-ok/60 text-ok"];

export function PickStackGame({ seed, onDone }: Props) {
  const rounds = useMemo(() => generatePickStack(seed), [seed]);
  const [round, setRound] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [locked, setLocked] = useState(false);
  const [picks, setPicks] = useState<number[]>([]);
  const [reasons, setReasons] = useState<string[]>([]);
  const current = rounds[round];

  function lockIn() {
    if (pick === null) return;
    setPicks((p) => [...p, pick]);
    setReasons((r) => [...r, reason.trim()]);
    setLocked(true);
  }

  function next() {
    if (round + 1 >= rounds.length) return onDone({ picks, reasons });
    setRound(round + 1);
    setPick(null);
    setReason("");
    setLocked(false);
  }

  return (
    <div className="mx-auto max-w-2xl">
      <p className="font-mono text-xs text-subtle">
        brief {round + 1} / {rounds.length}
      </p>
      <h3 className="mt-2 text-xl font-semibold tracking-tight">{current.title}</h3>
      <p className="mt-2 text-muted">{current.brief}</p>

      <div role="radiogroup" aria-label="Which stack?" className="mt-5 space-y-2">
        {current.options.map((option, i) => (
          <button
            key={option.stack}
            type="button"
            role="radio"
            aria-checked={pick === i}
            disabled={locked}
            onClick={() => setPick(i)}
            className={cn(
              "block w-full rounded-xl border p-3 text-left text-sm transition-colors",
              pick === i ? "border-accent bg-accent/10" : "hover:border-line-strong",
              locked && "cursor-default"
            )}
          >
            <span className="flex items-start justify-between gap-3">
              <span className="font-medium">{option.stack}</span>
              {locked ? <span className={cn("shrink-0 rounded-full border px-2 py-0.5 font-mono text-[11px]", POINT_STYLE[option.points])}>{option.points}/3</span> : null}
            </span>
            {locked ? <span className="mt-1.5 block text-xs leading-relaxed text-muted">{option.why}</span> : null}
          </button>
        ))}
      </div>

      <div className="mt-4">
        <label htmlFor="stack-reason" className="flex justify-between text-sm font-medium">
          <span>Why? (optional, for plus points)</span>
          <span className="font-mono text-xs text-subtle">
            {reason.length} / {REASON_MAX}
          </span>
        </label>
        <textarea
          id="stack-reason"
          rows={3}
          maxLength={REASON_MAX}
          value={reason}
          disabled={locked}
          onChange={(e) => setReason(e.target.value)}
          placeholder="What about this brief makes your pick the right one?"
          className="admin-input mt-1.5 resize-y text-base sm:text-sm"
        />
        <p className="mt-1 text-xs text-subtle">The AI grades the reasoning, 0 to 3, when you finish. Please don&apos;t include personal details.</p>
      </div>

      <div className="mt-5 flex justify-end">
        {locked ? (
          <Button onClick={next}>{round + 1 >= rounds.length ? "See my score" : "Next brief"}</Button>
        ) : (
          <Button disabled={pick === null} onClick={lockIn}>
            Lock it in
          </Button>
        )}
      </div>
    </div>
  );
}
