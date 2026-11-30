/**
 * components/games/LogHuntGame.tsx — Log Hunt's terminal.
 *
 * Ten rounds of ten log lines; pick the one that's wrong before the round's
 * clock runs out. Each pick is judged (by the server when online), and the
 * right line is shown either way, so every round teaches something.
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { roundTimeLimit, type PublicLogRound } from "@/lib/games/loghunt";
import { cn } from "@/lib/utils";

type Judgement = { correct: boolean; answer: number };

const LEVEL_COLOR = { DEBUG: "text-subtle", INFO: "text-accent-text", WARN: "text-warn", ERROR: "text-down" } as const;

export function LogHuntGame({
  rounds,
  judge,
  onDone,
}: {
  rounds: PublicLogRound[];
  judge: (round: number, line: number) => Promise<Judgement>;
  onDone: () => void;
}) {
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [verdict, setVerdict] = useState<Judgement | null>(null);
  const [correct, setCorrect] = useState(0);
  const [timeLeft, setTimeLeft] = useState(roundTimeLimit(0));
  const busy = useRef(false);

  const pick = useCallback(
    async (line: number) => {
      if (busy.current) return;
      busy.current = true;
      setPicked(line);
      try {
        const result = await judge(round, line);
        setVerdict(result);
        if (result.correct) setCorrect((c) => c + 1);
      } catch {
        setVerdict({ correct: false, answer: -1 });
      }
      setTimeout(() => {
        if (round < rounds.length - 1) {
          setRound(round + 1);
          setPicked(null);
          setVerdict(null);
          setTimeLeft(roundTimeLimit(round + 1));
          busy.current = false;
        } else {
          onDone();
        }
      }, 1100);
    },
    [judge, onDone, round, rounds.length]
  );

  // The round's clock; running out counts as a miss (line −1).
  useEffect(() => {
    if (picked !== null) return;
    if (timeLeft <= 0) {
      void pick(-1);
      return;
    }
    const timer = setTimeout(() => setTimeLeft((t) => Math.max(0, t - 0.1)), 100);
    return () => clearTimeout(timer);
  }, [timeLeft, picked, pick]);

  const limit = roundTimeLimit(round);
  const { lines, file } = rounds[round];

  return (
    <div>
      <div className="mb-3 flex items-center justify-between font-mono text-xs text-subtle">
        <span>
          round {round + 1}/{rounds.length} · {correct} found
        </span>
        <span className={timeLeft < 3 ? "text-down" : undefined}>{timeLeft.toFixed(1)}s</span>
      </div>
      <div className="mb-4 h-1 overflow-hidden rounded-full bg-raised" aria-hidden="true">
        <div className={cn("h-full transition-[width] duration-100 ease-linear", timeLeft < 3 ? "bg-down" : "bg-accent")} style={{ width: `${(timeLeft / limit) * 100}%` }} />
      </div>

      <div className="overflow-hidden rounded-xl border bg-panel">
        <div className="flex items-center justify-between border-b px-4 py-2 font-mono text-[11px] text-subtle">
          <span>tail -f {file}</span>
          <span>one of these is wrong</span>
        </div>
        <ol className="divide-y divide-line font-mono text-[12px] leading-5 sm:text-[13px]">
          {lines.map((line, index) => {
            const isAnswer = verdict && verdict.answer === index;
            const isWrongPick = verdict && picked === index && !verdict.correct;
            return (
              <li key={index}>
                <button
                  type="button"
                  onClick={() => pick(index)}
                  disabled={picked !== null}
                  className={cn(
                    "grid w-full grid-cols-[auto_1fr] gap-x-3 px-4 py-2 text-left transition-colors sm:grid-cols-[6.5rem_3.5rem_8rem_1fr]",
                    picked === null && "hover:bg-raised",
                    isAnswer && "bg-ok/15",
                    isWrongPick && "bg-down/15"
                  )}
                >
                  <span className="text-subtle">{line.time}</span>
                  <span className={cn("hidden sm:inline", LEVEL_COLOR[line.level])}>{line.level}</span>
                  <span className="hidden truncate text-muted sm:inline">{line.service}</span>
                  <span className="col-span-2 break-all text-fg/90 sm:col-span-1">{line.message}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <p className="mt-3 h-5 text-center text-sm" aria-live="polite">
        {verdict ? (verdict.correct ? <span className="text-ok">Found it.</span> : <span className="text-down">{picked === -1 ? "Time's up." : "Not that one."} The highlighted line was off.</span>) : null}
      </p>
    </div>
  );
}
