/**
 * components/games/GuessLogoGame.tsx — Guess the Logo.
 *
 * Ten rounds: a logo and four names, against a clock that tightens from 10
 * to 8 seconds. Each pick is judged by the server (or, offline, by the key
 * the shell holds), then the right name lights up before the next round.
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PublicGuessRound } from "@/lib/games/logoquiz";
import { cn } from "@/lib/utils";
import { LOGO_CREDIT, LogoGlyph } from "./LogoGlyph";

type Verdict = { correct: boolean; answer: number };

type Props = {
  rounds: PublicGuessRound[];
  judge: (round: number, pick: number) => Promise<Verdict>;
  onDone: () => void;
};

const timeFor = (round: number) => 10 - Math.floor(round / 4);

export function GuessLogoGame({ rounds, judge, onDone }: Props) {
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [left, setLeft] = useState(timeFor(0));
  const [score, setScore] = useState(0);
  const busy = useRef(false);
  const current = rounds[round];

  const choose = useCallback(
    async (pick: number) => {
      if (busy.current) return;
      busy.current = true;
      setPicked(pick);
      try {
        const result = await judge(round, pick);
        setVerdict(result);
        if (result.correct) setScore((s) => s + 1);
      } catch {
        setVerdict({ correct: false, answer: -1 });
      }
      setTimeout(() => {
        busy.current = false;
        if (round + 1 >= rounds.length) return onDone();
        setRound(round + 1);
        setPicked(null);
        setVerdict(null);
        setLeft(timeFor(round + 1));
      }, 900);
    },
    [judge, onDone, round, rounds.length]
  );

  // The clock: at zero the round counts as missed.
  useEffect(() => {
    if (verdict || picked !== null) return;
    if (left <= 0) {
      void choose(-1);
      return;
    }
    const timer = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [choose, left, picked, verdict]);

  return (
    <div className="mx-auto max-w-lg">
      <div className="flex items-center justify-between font-mono text-xs text-subtle">
        <span>
          round {round + 1} / {rounds.length}
        </span>
        <span>{score} right</span>
        <span className={cn(left <= 3 && !verdict && "text-down")}>{verdict || picked !== null ? "·" : `${left}s`}</span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded bg-raised" aria-hidden="true">
        <div className="h-full bg-accent transition-[width] duration-1000 ease-linear" style={{ width: `${(left / timeFor(round)) * 100}%` }} />
      </div>

      <div className="mt-8 flex justify-center">
        <LogoGlyph key={round} path={current.path} hex={current.hex} look={current.reveal} part={round} size={160} label="The logo to name" />
      </div>
      <p className="mt-3 text-center font-mono text-[11px] uppercase tracking-wider text-subtle">
        {current.reveal === "colour" ? "in colour" : current.reveal === "plain" ? "without its colour" : "just a part of it"}
      </p>

      <div className="mt-6 grid grid-cols-2 gap-2" role="group" aria-label="Which is it?">
        {current.choices.map((name, i) => {
          const isAnswer = verdict && verdict.answer === i;
          const wrongPick = verdict && picked === i && !verdict.correct;
          return (
            <button
              key={name}
              type="button"
              disabled={picked !== null}
              onClick={() => void choose(i)}
              className={cn(
                "h-12 rounded-xl border px-3 text-sm font-medium transition-colors",
                isAnswer ? "border-ok bg-ok/15 text-fg" : wrongPick ? "border-down bg-down/15" : "hover:border-line-strong hover:bg-raised"
              )}
            >
              {name}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className="mt-3 h-5 text-center text-sm">
        {verdict ? (verdict.correct ? "Right." : picked === -1 ? `Time. It was ${current.choices[verdict.answer] ?? "…"}.` : `It was ${current.choices[verdict.answer] ?? "…"}.`) : ""}
      </p>
      <p className="mt-6 text-center text-[11px] text-subtle">{LOGO_CREDIT}</p>
    </div>
  );
}
