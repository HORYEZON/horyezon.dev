/**
 * components/games/InOrderGame.tsx — Put It in Order.
 *
 * Four rounds, each a process with its steps shuffled. Drag a step onto
 * another's place, tap two steps to swap them, or use ↑ ↓ (keyboard
 * friendly). "Lock it in" marks each step right or wrong and shows where
 * the wrong ones belong, then moves on.
 */
"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { SEQUENCES, generateInOrder } from "@/lib/games/inorder";
import { cn } from "@/lib/utils";

type Props = { seed: number; onDone: (orders: string[][]) => void };

/** `order` with the item at `from` moved to `to`. */
function moved(order: string[], from: number, to: number): string[] {
  const next = [...order];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function InOrderGame({ seed, onDone }: Props) {
  const rounds = useMemo(() => generateInOrder(seed), [seed]);
  const [round, setRound] = useState(0);
  const [order, setOrder] = useState<string[]>(rounds[0].steps);
  const [selected, setSelected] = useState<number | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const [locked, setLocked] = useState(false);
  const [orders, setOrders] = useState<string[][]>([]);
  const current = rounds[round];
  const right = SEQUENCES.find((sequence) => sequence.id === current.id)!.steps;

  function tap(index: number) {
    if (locked) return;
    if (selected === null) return setSelected(index);
    if (selected !== index) {
      const next = [...order];
      [next[selected], next[index]] = [next[index], next[selected]];
      setOrder(next);
    }
    setSelected(null);
  }

  function lockIn() {
    setOrders((all) => [...all, order]);
    setLocked(true);
    setSelected(null);
  }

  function next() {
    const all = orders;
    if (round + 1 >= rounds.length) return onDone(all);
    setRound(round + 1);
    setOrder(rounds[round + 1].steps);
    setLocked(false);
  }

  const correct = order.filter((step, i) => step === right[i]).length;

  return (
    <div className="mx-auto max-w-lg">
      <p className="font-mono text-xs text-subtle">
        round {round + 1} / {rounds.length}
      </p>
      <h3 className="mt-2 text-xl font-semibold tracking-tight">{current.title}</h3>
      <p className="mt-1 text-sm text-muted">{locked ? `${correct} of ${right.length} in the right place.` : "First step at the top."}</p>

      <ol className="mt-4 space-y-2">
        {order.map((step, i) => {
          const good = locked && step === right[i];
          return (
            <li
              key={step}
              draggable={!locked}
              onDragStart={() => setDragging(i)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => {
                if (dragging !== null && dragging !== i) setOrder(moved(order, dragging, i));
                setDragging(null);
              }}
              className={cn(
                "flex items-center gap-2 rounded-xl border bg-panel px-3 py-2 text-sm",
                selected === i && "border-accent ring-2 ring-accent/30",
                locked && (good ? "border-ok/60 bg-ok/10" : "border-down/50 bg-down/10")
              )}
            >
              <span className="w-5 font-mono text-xs text-subtle">{i + 1}</span>
              <button type="button" onClick={() => tap(i)} disabled={locked} className="min-w-0 flex-1 text-left" aria-pressed={selected === i}>
                {step}
                {locked && !good ? <span className="block text-xs text-subtle">belongs at {right.indexOf(step) + 1}</span> : null}
              </button>
              {!locked ? (
                <span className="flex">
                  <button type="button" aria-label={`Move "${step}" up`} disabled={i === 0} onClick={() => setOrder(moved(order, i, i - 1))} className="rounded p-1 text-muted hover:text-fg disabled:opacity-30">
                    <ArrowUp size={14} aria-hidden="true" />
                  </button>
                  <button type="button" aria-label={`Move "${step}" down`} disabled={i === order.length - 1} onClick={() => setOrder(moved(order, i, i + 1))} className="rounded p-1 text-muted hover:text-fg disabled:opacity-30">
                    <ArrowDown size={14} aria-hidden="true" />
                  </button>
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>

      <div className="mt-5 flex justify-end">
        {locked ? <Button onClick={next}>{round + 1 >= rounds.length ? "See my score" : "Next round"}</Button> : <Button onClick={lockIn}>Lock it in</Button>}
      </div>
    </div>
  );
}
