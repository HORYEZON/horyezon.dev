/**
 * components/games/PipelineGame.tsx — the Pipeline Fix board.
 *
 * Tap a tile to turn it clockwise. Cells the flow reaches from `commit` light
 * up as you go, so you can see how far the pipeline gets. When it runs from
 * commit through build and test to prod, the next (bigger) board starts.
 *
 * Tiles are drawn from their STARTING shape and spun with CSS (turns × 90°),
 * so every turn animates; the lit/unlit state comes from the real masks.
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import { E, N, S, W, applyTurns, flowFrom, generatePipelineGame, isSolved } from "@/lib/games/pipeline";
import { cn } from "@/lib/utils";

const ARMS: Array<{ bit: number; rect: [number, number, number, number] }> = [
  { bit: N, rect: [39, 0, 22, 61] },
  { bit: E, rect: [39, 39, 61, 22] },
  { bit: S, rect: [39, 39, 22, 61] },
  { bit: W, rect: [0, 39, 61, 22] },
];

function Tile({ mask, turns, lit, label, fixed }: { mask: number; turns: number; lit: boolean; label: string | null; fixed: boolean }) {
  return (
    <svg viewBox="0 0 100 100" className="size-full" aria-hidden="true">
      <rect width="100" height="100" rx="10" className={fixed ? "fill-raised" : "fill-panel"} />
      <g style={{ transform: `rotate(${turns * 90}deg)`, transformOrigin: "50px 50px", transition: "transform 160ms ease-out" }}>
        {ARMS.filter((arm) => mask & arm.bit).map((arm) => (
          <rect key={arm.bit} x={arm.rect[0]} y={arm.rect[1]} width={arm.rect[2]} height={arm.rect[3]} className={lit ? "fill-accent" : "fill-subtle/50"} />
        ))}
        <circle cx="50" cy="50" r="11" className={lit ? "fill-accent" : "fill-subtle/50"} />
      </g>
      {label ? (
        <>
          {/* A plate behind the label keeps it readable over a pipe. */}
          <rect x="14" y="80" width="72" height="17" rx="4" className="fill-bg/85" />
          <text x="50" y="93" textAnchor="middle" className="fill-fg font-mono" style={{ fontSize: 13, fontWeight: 600 }}>
            {label}
          </text>
        </>
      ) : null}
    </svg>
  );
}

export function PipelineGame({ seed, onDone }: { seed: number; onDone: (turns: number[][]) => void }) {
  const boards = useMemo(() => generatePipelineGame(seed), [seed]);
  const [round, setRound] = useState(0);
  const [turns, setTurns] = useState<number[][]>(() => boards.map((board) => board.cells.map(() => 0)));

  const board = boards[round];
  const masks = applyTurns(board, turns[round]);
  const reached = flowFrom(board, masks);
  const solved = isSolved(board, masks);

  useEffect(() => {
    if (!solved) return;
    const timer = setTimeout(() => {
      if (round < boards.length - 1) setRound(round + 1);
      else onDone(turns);
    }, 650);
    return () => clearTimeout(timer);
    // turns is read at the moment the last board is solved
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solved, round]);

  function turn(index: number) {
    if (solved || board.cells[index].fixed) return;
    setTurns((current) => current.map((list, r) => (r === round ? list.map((t, i) => (i === index ? t + 1 : t)) : list)));
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between font-mono text-xs text-subtle">
        <span>
          board {round + 1}/{boards.length} · {board.width}×{board.height}
        </span>
        <span className={solved ? "text-ok" : undefined}>{solved ? "● deployed to prod" : "○ pipeline broken"}</span>
      </div>
      <div
        className="mx-auto grid w-full max-w-md gap-1.5"
        style={{ gridTemplateColumns: `repeat(${board.width}, minmax(0, 1fr))` }}
        role="grid"
        aria-label={`Pipeline board ${round + 1}`}
      >
        {board.cells.map((cell, index) => {
          const x = index % board.width;
          const y = Math.floor(index / board.width);
          return (
            <button
              key={`${round}-${index}`}
              type="button"
              role="gridcell"
              onClick={() => turn(index)}
              disabled={cell.fixed || solved}
              aria-label={`${cell.label ?? "pipe"} at row ${y + 1}, column ${x + 1}${cell.fixed ? " (fixed)" : ", turn"}`}
              className={cn("aspect-square rounded-[10px] transition-transform", !cell.fixed && !solved && "hover:scale-[1.04] active:scale-95")}
            >
              <Tile mask={cell.mask} turns={turns[round][index]} lit={reached.has(index)} label={cell.label} fixed={cell.fixed} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
