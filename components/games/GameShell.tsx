/**
 * components/games/GameShell.tsx — everything around a game: rules, your
 * name, start, the game itself, then the result.
 *
 * Online: the server starts a session, judges, times and scores (see
 * lib/games/server.ts), and the score goes on the leaderboard.
 * Offline (no database yet): the same game runs from a local seed and is
 * scored in the browser with the same functions, but isn't saved. The logo
 * games need drawings only the server has, so their start still answers
 * offline, with the round and its key (sessionId null).
 *
 * Your name and best score are remembered in this browser (localStorage).
 *
 * Each game's code (and the offline scoring) is downloaded only when that
 * game starts: the page itself carries just this shell, the rules and the
 * preview reel.
 */
"use client";

import { Play, RotateCcw, Trophy } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import type { GameInfo } from "@/lib/games/catalog";
import type { PublicLogRound } from "@/lib/games/loghunt";
import type { Domain, PublicGuessRound, SortItem } from "@/lib/games/logoquiz";
import { NAME_RULE, cleanPlayerName } from "@/lib/games/names";
import type { Placement } from "@/lib/games/podpacker";
import { newSeed } from "@/lib/games/random";
import type { ReviewLine } from "@/lib/games/review";
import { cn } from "@/lib/utils";

const loading = () => <p className="py-16 text-center font-mono text-sm text-subtle">Loading the game…</p>;
const PipelineGame = dynamic(() => import("./PipelineGame").then((m) => m.PipelineGame), { ssr: false, loading });
const LogHuntGame = dynamic(() => import("./LogHuntGame").then((m) => m.LogHuntGame), { ssr: false, loading });
const PodPackerGame = dynamic(() => import("./PodPackerGame").then((m) => m.PodPackerGame), { ssr: false, loading });
const CodeSprintGame = dynamic(() => import("./CodeSprintGame").then((m) => m.CodeSprintGame), { ssr: false, loading });
const GuessLogoGame = dynamic(() => import("./GuessLogoGame").then((m) => m.GuessLogoGame), { ssr: false, loading });
const StackSortGame = dynamic(() => import("./StackSortGame").then((m) => m.StackSortGame), { ssr: false, loading });
const PickStackGame = dynamic(() => import("./PickStackGame").then((m) => m.PickStackGame), { ssr: false, loading });
const InOrderGame = dynamic(() => import("./InOrderGame").then((m) => m.InOrderGame), { ssr: false, loading });

type Session = {
  /** null = offline (not saved). */
  id: string | null;
  seed: number;
  rounds?: PublicLogRound[];
  guessRounds?: PublicGuessRound[];
  items?: SortItem[];
  /** Offline only: the answer key lives here instead of on the server. */
  answers?: number[];
  sortAnswers?: Record<string, Domain>;
  startedAt: number;
};

type StartBody = { sessionId: string | null; seed?: number; rounds?: unknown[]; items?: SortItem[]; answers?: number[] | Record<string, Domain> };

type Result = { score: number; rank?: number; details?: Record<string, string | number>; review?: ReviewLine[]; offline: boolean };

type Phase = "intro" | "starting" | "playing" | "submitting" | "result";

/** `preview`: the game's preview reel, shown with the rules before Start (rendered on the server). */
export function GameShell({ game, preview }: { game: GameInfo; preview?: React.ReactNode }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("intro");
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [best, setBest] = useState<number | null>(null);
  const correct = useRef(0);

  useEffect(() => {
    setName(localStorage.getItem("arcade:name") ?? "");
    const stored = Number(localStorage.getItem(`arcade:best:${game.id}`));
    setBest(Number.isFinite(stored) && stored > 0 ? stored : null);
  }, [game.id]);

  async function start() {
    const clean = cleanPlayerName(name);
    if (!clean) return setNameError(`Choose a name: ${NAME_RULE}.`);
    localStorage.setItem("arcade:name", clean);
    setName(clean);
    setNameError(null);
    setError(null);
    setPhase("starting");
    correct.current = 0;
    try {
      const response = await fetch(`/api/games/${game.id}/start`, { method: "POST" });
      if (response.status === 503) {
        // No database: play offline with a local seed.
        const seed = newSeed();
        const offline: Session = { id: null, seed, startedAt: Date.now() };
        if (game.id === "log-hunt") Object.assign(offline, (await import("@/lib/games/loghunt")).generateLogHunt(seed));
        setSession(offline);
      } else if (response.ok) {
        const body = (await response.json()) as StartBody;
        const next: Session = { id: body.sessionId, seed: body.seed ?? 0, items: body.items, startedAt: Date.now() };
        if (game.id === "guess-logo") next.guessRounds = body.rounds as PublicGuessRound[];
        else next.rounds = body.rounds as PublicLogRound[] | undefined;
        // An offline logo round comes with its key.
        if (Array.isArray(body.answers)) next.answers = body.answers;
        else if (body.answers) next.sortAnswers = body.answers;
        setSession(next);
      } else {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Couldn't start the game.");
      }
      setPhase("playing");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't start the game.");
      setPhase("intro");
    }
  }

  const judge = useCallback(
    async (round: number, line: number) => {
      if (!session) throw new Error("No game");
      if (session.id === null) {
        const answer = session.answers![round];
        if (line === answer) correct.current++;
        return { correct: line === answer, answer };
      }
      const response = await fetch(`/api/games/${game.id}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: session.id, round, line }),
      });
      if (!response.ok) throw new Error("Couldn't judge that pick.");
      const verdict = (await response.json()) as { correct: boolean; answer: number };
      if (verdict.correct) correct.current++;
      return verdict;
    },
    [game.id, session]
  );

  function remember(score: number) {
    if (best === null || score > best) {
      localStorage.setItem(`arcade:best:${game.id}`, String(score));
      setBest(score);
    }
  }

  /** Offline: the same scoring the server uses, on browser time (each game's module loaded as needed). */
  async function scoreLocally(answer: unknown): Promise<number> {
    const seconds = (Date.now() - session!.startedAt) / 1000;
    const seed = session!.seed;
    switch (game.id) {
      case "pipeline-fix": {
        const { generatePipelineGame, scorePipeline } = await import("@/lib/games/pipeline");
        return scorePipeline(generatePipelineGame(seed), (answer as { turns: number[][] }).turns, seconds);
      }
      case "pod-packer":
        return (await import("@/lib/games/podpacker")).scorePodPacker(3, seconds);
      case "code-sprint": {
        const { scoreSprint, snippetFor } = await import("@/lib/games/codesprint");
        return scoreSprint(snippetFor(seed).code, (answer as { typed: string }).typed, seconds).score;
      }
      case "log-hunt":
        return (await import("@/lib/games/loghunt")).scoreLogHunt(correct.current, seconds);
      case "guess-logo":
        return (await import("@/lib/games/logoquiz")).scoreGuessLogo(correct.current, seconds);
      case "stack-sort":
        return (await import("@/lib/games/logoquiz")).scoreStackSort((answer as { placements: Record<string, string> }).placements, session!.sortAnswers ?? {}, seconds).score;
      case "pick-stack": {
        // Offline there's no AI: a real sentence earns the flat 1.
        const { generatePickStack, isRealReason, scorePickStack } = await import("@/lib/games/pickstack");
        const { picks, reasons } = answer as { picks: number[]; reasons: string[] };
        return scorePickStack(generatePickStack(seed), picks, reasons.map((r) => (isRealReason(r) ? 1 : 0))).score;
      }
      case "in-order": {
        const { generateInOrder, scoreInOrder } = await import("@/lib/games/inorder");
        return scoreInOrder(generateInOrder(seed), (answer as { orders: string[][] }).orders, seconds).score;
      }
    }
  }

  async function finish(answer: unknown) {
    if (!session) return;
    if (session.id === null) {
      const score = await scoreLocally(answer);
      remember(score);
      setResult({ score, offline: true });
      setPhase("result");
      return;
    }
    setPhase("submitting");
    try {
      const response = await fetch(`/api/games/${game.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: session.id, name, answer }),
      });
      const body = (await response.json().catch(() => ({}))) as Result & { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Couldn't post the score.");
      remember(body.score);
      setResult({ ...body, offline: false });
      setPhase("result");
      router.refresh(); // the leaderboard beside the game
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't post the score.");
      setPhase("intro");
    }
  }

  if (phase === "playing" && session) {
    return (
      <div>
        {game.id === "pipeline-fix" ? <PipelineGame seed={session.seed} onDone={(turns) => finish({ turns })} /> : null}
        {game.id === "log-hunt" ? <LogHuntGame rounds={session.rounds!} judge={judge} onDone={() => finish({})} /> : null}
        {game.id === "pod-packer" ? <PodPackerGame seed={session.seed} onDone={(placements: Placement[]) => finish({ placements })} /> : null}
        {game.id === "code-sprint" ? <CodeSprintGame seed={session.seed} onDone={(typed) => finish({ typed })} /> : null}
        {game.id === "guess-logo" ? <GuessLogoGame rounds={session.guessRounds!} judge={judge} onDone={() => finish({})} /> : null}
        {game.id === "stack-sort" ? <StackSortGame items={session.items!} onDone={(placements) => finish({ placements })} /> : null}
        {game.id === "pick-stack" ? <PickStackGame seed={session.seed} onDone={(answer) => finish(answer)} /> : null}
        {game.id === "in-order" ? <InOrderGame seed={session.seed} onDone={(orders) => finish({ orders })} /> : null}
        {session.id === null ? <p className="mt-4 text-center font-mono text-[11px] text-subtle">offline round: scores aren&apos;t saved yet</p> : null}
      </div>
    );
  }

  if (phase === "submitting") {
    return <p className="py-16 text-center font-mono text-sm text-subtle">Checking your answer…</p>;
  }

  if (phase === "result" && result) {
    return (
      <div className="flex flex-col items-center py-8 text-center">
        <Trophy size={28} className="text-accent-text" aria-hidden="true" />
        <p className="mt-4 font-mono text-xs uppercase tracking-[0.18em] text-subtle">Score</p>
        <p className="mt-1 text-5xl font-semibold tracking-display tabular-nums">{result.score.toLocaleString("en-US")}</p>
        {result.rank ? <p className="mt-2 text-muted">#{result.rank} on the leaderboard</p> : null}
        {result.details ? (
          <p className="mt-2 font-mono text-xs text-subtle">
            {Object.entries(result.details)
              .map(([key, value]) => `${key} ${value}`)
              .join(" · ")}
          </p>
        ) : null}
        {result.review?.length ? (
          <ul className="mt-6 w-full max-w-xl space-y-2 text-left text-sm">
            {result.review.map((line) => (
              <li key={line.label} className={cn("rounded-xl border px-3 py-2", line.good ? "border-ok/40" : "border-line")}>
                <span className="flex flex-wrap justify-between gap-x-3">
                  <span className="font-medium">{line.label}</span>
                  <span className={cn("font-mono text-xs", line.good ? "text-ok" : "text-muted")}>{line.value}</span>
                </span>
                {line.note ? <span className="mt-0.5 block text-xs text-subtle">{line.note}</span> : null}
              </li>
            ))}
          </ul>
        ) : null}
        {result.offline ? <p className="mt-3 text-xs text-subtle">Played offline: the leaderboard opens once the database is connected.</p> : null}
        {best !== null ? <p className="mt-1 text-xs text-subtle">Your best: {best.toLocaleString("en-US")}</p> : null}
        <Button className="mt-8" onClick={() => setPhase("intro")}>
          <RotateCcw size={15} /> Play again
        </Button>
      </div>
    );
  }

  // Intro
  return (
    <div className="mx-auto max-w-md py-6">
      {preview ? <div className="mb-6">{preview}</div> : null}
      <ol className="space-y-2 text-sm text-muted">
        {game.rules.map((rule, i) => (
          <li key={rule} className="flex gap-3">
            <span className="font-mono text-xs text-accent-text">{String(i + 1).padStart(2, "0")}</span>
            {rule}
          </li>
        ))}
      </ol>
      {game.bestOn === "desktop" ? <p className="mt-3 font-mono text-xs text-warn">Best with a keyboard.</p> : null}
      <form
        className="mt-6 flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          void start();
        }}
      >
        <label htmlFor="player-name" className="sr-only">
          Your name for the leaderboard
        </label>
        <input
          id="player-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name for the board"
          maxLength={16}
          // 16px on phones, so iOS Safari doesn't zoom in on the name field.
          className="admin-input flex-1 text-base sm:text-sm"
          aria-describedby={nameError ? "player-name-error" : undefined}
        />
        <Button type="submit" disabled={phase === "starting"}>
          <Play size={15} /> {phase === "starting" ? "Starting…" : "Start"}
        </Button>
      </form>
      {nameError ? (
        <p id="player-name-error" className="mt-2 text-sm text-down">
          {nameError}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 text-sm text-down">
          {error}
        </p>
      ) : null}
      {best !== null ? <p className="mt-3 text-center font-mono text-xs text-subtle">your best: {best.toLocaleString("en-US")}</p> : null}
    </div>
  );
}
