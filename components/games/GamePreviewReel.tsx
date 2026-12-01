/**
 * components/games/GamePreviewReel.tsx — a few seconds of a game "playing",
 * looped like a muted video, before anyone presses Start.
 *
 * kalamari.arts' and scriptovernovel.music's idea (their GamePreviewReel):
 * no video files, just the game's own pieces moving, so a reel can never go
 * stale and costs nothing to host. Here it's CSS animation (the `reel-*`
 * keyframes in app/globals.css), with no JavaScript, so this renders on the
 * server:
 *
 *   Pipeline Fix       pipe tiles turn into place, then the flow lights up
 *   Log Hunt           a scan runs down the log and stops on the odd line
 *   Pod Packer         pods drop onto nodes and their bars fill
 *   Code Sprint        a line of code types itself
 *   Guess the Logo     a logo comes into focus; the right name lights up
 *   Where Does It…     logos fly into their places
 *   Pick the Stack     a brief, a pick, and its 3/3
 *   Put It in Order    two steps swap into place and turn green
 *
 * Every animation ends on the settled scene, which is all that visitors who
 * ask for reduced motion see. On /play the reels play while a card is
 * pointed at (`hoverOnly`); on a phone, and on a game's own page, they play.
 */
import { Play } from "lucide-react";
import type { GameId } from "@/lib/games/catalog";
import { cn } from "@/lib/utils";

export type ReelLogo = { title: string; path: string; hex: string };

const delay = (seconds: number) => ({ animationDelay: `${seconds}s` });

function Glyph({ logo, size }: { logo: ReelLogo; size: number }) {
  return (
    <span className="inline-flex items-center justify-center rounded-lg bg-[#f4f4f6]" style={{ width: size, height: size }}>
      <svg viewBox="0 0 24 24" width={size * 0.6} height={size * 0.6} aria-hidden="true">
        <path d={logo.path} fill={logo.hex} />
      </svg>
    </span>
  );
}

/** A 6 × 3 board: commit (top left) to prod (bottom right). Three tiles turn into place, then the flow lights up. */
const PIPE: Record<number, string> = { 0: "─", 1: "─", 2: "┐", 8: "│", 14: "└", 15: "─", 16: "─", 17: "─" };
const TURNING = [2, 8, 15];

function PipelineScene() {
  return (
    <div className="grid grid-cols-6 gap-1.5">
      {Array.from({ length: 18 }, (_, i) => {
        const pipe = PIPE[i];
        const turn = TURNING.indexOf(i);
        return (
          <span key={i} className={cn("flex size-9 items-center justify-center rounded-md border font-mono text-xl", pipe ? "reel-glow border-white/20 text-white/70" : "border-white/5 text-white/15")}>
            {pipe ? (
              <span className={turn >= 0 ? "reel-turn inline-block" : undefined} style={turn >= 0 ? delay(turn * 0.45) : undefined}>
                {pipe}
              </span>
            ) : (
              // An empty tile: a dot drawn, not typed, so it isn't text to check for contrast.
              <span className="size-1 rounded-full bg-white/15" />
            )}
          </span>
        );
      })}
    </div>
  );
}

function LogScene() {
  const lines = ["GET /v1/projects 200 31ms", "GET /health 200 4ms", "POST /v1/auth 201 88ms", "GET /v1/search 503 42ms", "GET /v1/status 200 12ms", "GET /v1/games/top 200 27ms"];
  return (
    <div className="relative w-full max-w-sm font-mono text-[10px] leading-6 text-white/70">
      <span className="reel-scan absolute inset-x-0 top-0 h-6 rounded bg-white/10" aria-hidden="true" />
      {lines.map((line, i) => (
        <p key={line} className={cn("relative rounded px-2", i === 3 && "reel-flag")}>
          <span className="text-white/60">14:0{i}:1{i} INFO </span>
          {line}
        </p>
      ))}
    </div>
  );
}

function PodScene() {
  return (
    <div className="flex items-end gap-4">
      {[0, 1, 2].map((node) => (
        <div key={node} className="w-20 rounded-lg border border-white/15 p-1.5">
          <div className="flex h-16 flex-col-reverse gap-1">
            {[0, 1].map((pod) => (
              <span key={pod} className="reel-drop h-6 rounded bg-accent/70" style={delay(node * 0.5 + pod * 0.25)} />
            ))}
          </div>
          <span className="mt-1.5 block h-1 rounded bg-white/10">
            <span className="reel-fill block h-1 rounded bg-ok" style={{ ...delay(node * 0.5), ["--w" as string]: `${55 + node * 15}%` }} />
          </span>
          <span className="mt-1 block text-center font-mono text-[9px] text-white/60">node-{node + 1}</span>
        </div>
      ))}
    </div>
  );
}

function SprintScene() {
  return (
    <pre className="w-full max-w-sm rounded-lg bg-white/5 p-3 font-mono text-[11px] leading-5 text-white/60">
      <span className="relative block overflow-hidden whitespace-pre">
        {"const ok = await deploy(build);"}
        <span className="reel-type absolute inset-y-0 left-0 overflow-hidden whitespace-pre bg-[#0b0a0e] text-white">
          {"const ok = await deploy(build);"}
        </span>
      </span>
      <span className="block">{"if (!ok) rollback();"}</span>
    </pre>
  );
}

function GuessScene({ logos }: { logos: ReelLogo[] }) {
  const [answer, ...others] = logos;
  return (
    <div className="flex flex-col items-center gap-3">
      <span className="reel-focus">
        <Glyph logo={answer} size={64} />
      </span>
      <div className="grid grid-cols-2 gap-1.5">
        {[others[0], answer, others[1], others[2]].map((logo, i) => (
          <span key={logo.title} className={cn("rounded-md border border-white/15 px-2 py-1 text-center text-[10px] text-white/80", i === 1 && "reel-pick")}>
            {logo.title}
          </span>
        ))}
      </div>
    </div>
  );
}

function SortScene({ logos }: { logos: ReelLogo[] }) {
  const bins = ["Frontend", "Backend", "Database", "DevOps"];
  return (
    <div className="grid w-full max-w-sm grid-cols-4 gap-2">
      {bins.map((bin, i) => (
        <div key={bin} className="flex h-24 flex-col items-center justify-end gap-1 rounded-lg border border-white/15 pb-1.5">
          <span className="reel-fly" style={{ ...delay(i * 0.4), ["--fx" as string]: `${(1.5 - i) * 60}px` }}>
            <Glyph logo={logos[i]} size={30} />
          </span>
          <span className="font-mono text-[8px] uppercase tracking-wider text-white/60">{bin}</span>
        </div>
      ))}
    </div>
  );
}

function StackScene() {
  const options = ["Firestore from the app", "Spring + PostgreSQL ledger", "Node + MongoDB"];
  return (
    <div className="w-full max-w-sm">
      <p className="text-[11px] font-semibold text-white">A bank&apos;s core ledger</p>
      <div className="mt-2 space-y-1.5">
        {options.map((option, i) => (
          <div key={option} className={cn("flex items-center justify-between rounded-md border border-white/15 px-2 py-1.5 text-[10px] text-white/80", i === 1 && "reel-pick")}>
            {option}
            {i === 1 ? <span className="reel-pop rounded-full border border-ok/70 px-1.5 font-mono text-[9px] text-ok">3/3</span> : null}
          </div>
        ))}
      </div>
    </div>
  );
}

function OrderScene() {
  const steps = ["Plan", "Build", "Code", "Test"];
  return (
    <ol className="w-full max-w-[14rem] space-y-1.5">
      {steps.map((step, i) => (
        <li
          key={step}
          className={cn(
            "rounded-md border border-white/15 px-2 py-1.5 text-[11px] text-white/85",
            i === 1 && "reel-swap-down reel-settle",
            i === 2 && "reel-swap-up reel-settle",
            (i === 0 || i === 3) && "reel-settle"
          )}
        >
          <span className="mr-2 font-mono text-[9px] text-white/60">{i + 1}</span>
          {step}
        </li>
      ))}
    </ol>
  );
}

export function GamePreviewReel({ game, logos, hoverOnly = false, className }: { game: GameId; logos: ReelLogo[]; hoverOnly?: boolean; className?: string }) {
  return (
    <div
      className={cn("reel relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#0b0a0e] p-4", hoverOnly && "reel-hover-only", className)}
      aria-hidden="true"
    >
      {game === "pipeline-fix" ? <PipelineScene /> : null}
      {game === "log-hunt" ? <LogScene /> : null}
      {game === "pod-packer" ? <PodScene /> : null}
      {game === "code-sprint" ? <SprintScene /> : null}
      {game === "guess-logo" ? <GuessScene logos={logos} /> : null}
      {game === "stack-sort" ? <SortScene logos={logos} /> : null}
      {game === "pick-stack" ? <StackScene /> : null}
      {game === "in-order" ? <OrderScene /> : null}

      {/* The "video" chrome: a label, and a bar that runs with the loop. */}
      <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.2em] text-white/75">
        <Play size={8} className="fill-current" />
        Preview
      </span>
      <span className="absolute inset-x-0 bottom-0 h-0.5 bg-white/10">
        <span className="reel-progress block h-full bg-accent" />
      </span>
    </div>
  );
}
