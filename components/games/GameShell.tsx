/**
 * components/games/GameShell.tsx — everything around a game: rules, your
 * name, start, the game itself, then the result.
 *
 * Online: the server starts a session, judges, times and scores (see
 * lib/games/server.ts), and the score goes on the leaderboard.
 * Offline (no database yet): the same game runs from a local seed and is
 * scored in the browser with the same functions, but isn't saved.
 *
 * Your name and best score are remembered in this browser (localStorage).
 */
"use client";

import { Play, RotateCcw, Trophy } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import type { GameInfo } from "@/lib/games/catalog";
import { scoreSprint, snippetFor } from "@/lib/games/codesprint";
import { generateLogHunt, scoreLogHunt, type PublicLogRound } from "@/lib/games/loghunt";
import { NAME_RULE, cleanPlayerName } from "@/lib/games/names";
import { generatePipelineGame, scorePipeline } from "@/lib/games/pipeline";
import { scorePodPacker, type Placement } from "@/lib/games/podpacker";
import { newSeed } from "@/lib/games/random";
import { CodeSprintGame } from "./CodeSprintGame";
import { LogHuntGame } from "./LogHuntGame";
import { PipelineGame } from "./PipelineGame";
import { PodPackerGame } from "./PodPackerGame";

type Session = {
  /** null = offline (not saved). */
  id: string | null;
  seed: number;
  rounds?: PublicLogRound[];
  /** Offline Log Hunt only: the answer key lives here instead of the server. */
  answers?: number[];
  startedAt: number;
};

type Result = { score: number; rank?: number; details?: Record<string, string | number>; offline: boolean };

type Phase = "intro" | "starting" | "playing" | "submitting" | "result";

export function GameShell({ game }: { game: GameInfo }) {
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
        if (game.id === "log-hunt") Object.assign(offline, generateLogHunt(seed));
        setSession(offline);
      } else if (response.ok) {
        const body = (await response.json()) as { sessionId: string; seed?: number; rounds?: PublicLogRound[] };
        setSession({ id: body.sessionId, seed: body.seed ?? 0, rounds: body.rounds, startedAt: Date.now() });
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

  /** Offline: the same scoring the server uses, on browser time. */
  function scoreLocally(answer: unknown): number {
    const seconds = (Date.now() - session!.startedAt) / 1000;
    switch (game.id) {
      case "pipeline-fix":
        return scorePipeline(generatePipelineGame(session!.seed), (answer as { turns: number[][] }).turns, seconds);
      case "pod-packer":
        return scorePodPacker(3, seconds);
      case "code-sprint":
        return scoreSprint(snippetFor(session!.seed).code, (answer as { typed: string }).typed, seconds).score;
      case "log-hunt":
        return scoreLogHunt(correct.current, seconds);
    }
  }

  async function finish(answer: unknown) {
    if (!session) return;
    if (session.id === null) {
      const score = scoreLocally(answer);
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
          className="admin-input flex-1"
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
