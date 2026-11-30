/**
 * components/games/PodPackerGame.tsx — Pod Packer's scheduler view.
 *
 * Pick a pod from the queue, then the node to run it on. Nodes show how much
 * CPU and memory is left. A placement that breaks a rule is refused on the
 * spot with the reason (lib/games/podpacker.ts → canPlace). Tap a placed pod
 * to send it back to the queue. Three levels.
 */
"use client";

import { Cpu, MemoryStick, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { canPlace, checkPlacement, generatePodGame, type Placement, type Pod } from "@/lib/games/podpacker";
import { cn } from "@/lib/utils";

function PodChip({ pod, selected, onClick }: { pod: Pod; selected?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left font-mono text-xs transition-colors",
        selected ? "border-accent bg-accent/15 text-fg" : "bg-panel text-muted hover:border-line-strong hover:text-fg"
      )}
    >
      {pod.gpu ? <Sparkles size={12} className="text-warn" aria-label="GPU" /> : null}
      <span className="font-semibold text-fg">{pod.app}</span>
      <span>{pod.cpu}c</span>
      <span>{pod.mem}Gi</span>
    </button>
  );
}

function Bar({ used, total, icon }: { used: number; total: number; icon: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 font-mono text-[11px] text-subtle">
      {icon}
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
        <div className={cn("h-full rounded-full", used === total ? "bg-ok" : "bg-accent")} style={{ width: `${(used / total) * 100}%` }} />
      </div>
      <span className="w-10 text-right">
        {used}/{total}
      </span>
    </div>
  );
}

export function PodPackerGame({ seed, onDone }: { seed: number; onDone: (placements: Placement[]) => void }) {
  const levels = useMemo(() => generatePodGame(seed), [seed]);
  const [index, setIndex] = useState(0);
  const [placements, setPlacements] = useState<Placement[]>(() => levels.map(() => ({})));
  const [selected, setSelected] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const level = levels[index];
  const placement = placements[index];
  const queue = level.pods.filter((pod) => !placement[pod.id]);
  const complete = queue.length === 0 && checkPlacement(level, placement) === null;

  useEffect(() => {
    if (!complete) return;
    const timer = setTimeout(() => {
      if (index < levels.length - 1) {
        setIndex(index + 1);
        setSelected(null);
        setMessage(null);
      } else onDone(placements);
    }, 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [complete, index]);

  const update = (next: Placement) => setPlacements((all) => all.map((p, i) => (i === index ? next : p)));

  function schedule(nodeId: string) {
    if (!selected) return setMessage("Pick a pod from the queue first.");
    const problem = canPlace(level, placement, selected, nodeId);
    if (problem) return setMessage(problem);
    update({ ...placement, [selected]: nodeId });
    setSelected(null);
    setMessage(null);
  }

  function unschedule(podId: string) {
    const next = { ...placement };
    delete next[podId];
    update(next);
    setSelected(podId);
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-subtle">
        <span>
          level {index + 1}/{levels.length} · {level.pods.length - queue.length}/{level.pods.length} scheduled
        </span>
        <span className="flex flex-wrap gap-2">
          {level.rules.antiAffinity ? <span className="rounded border px-1.5 py-0.5">anti-affinity: api replicas apart</span> : null}
          {level.rules.gpuTaint ? <span className="rounded border border-warn/40 px-1.5 py-0.5 text-warn">taint: GPU node = GPU pods only</span> : null}
        </span>
      </div>

      <div className="rounded-xl border bg-panel/60 p-3">
        <p className="mb-2 font-mono text-[11px] uppercase tracking-wider text-subtle">Pending pods</p>
        <div className="flex min-h-9 flex-wrap gap-2">
          {queue.length === 0 ? <span className="font-mono text-xs text-ok">{complete ? "● all scheduled" : "—"}</span> : null}
          {queue.map((pod) => (
            <PodChip key={pod.id} pod={pod} selected={selected === pod.id} onClick={() => setSelected(selected === pod.id ? null : pod.id)} />
          ))}
        </div>
      </div>

      <p className="my-3 h-5 text-center text-sm text-down" aria-live="polite">
        {message}
      </p>

      <div className={cn("grid gap-3", level.nodes.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3")}>
        {level.nodes.map((node) => {
          const pods = level.pods.filter((pod) => placement[pod.id] === node.id);
          const cpu = pods.reduce((sum, pod) => sum + pod.cpu, 0);
          const mem = pods.reduce((sum, pod) => sum + pod.mem, 0);
          return (
            <div
              key={node.id}
              role="button"
              tabIndex={0}
              onClick={() => schedule(node.id)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && schedule(node.id)}
              aria-label={`Schedule on ${node.name}`}
              className={cn(
                "cursor-pointer rounded-xl border p-3 transition-colors",
                selected ? "border-accent/50 hover:border-accent hover:bg-accent/5" : "hover:border-line-strong"
              )}
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-sm font-semibold">{node.name}</span>
                {node.gpu ? <span className="rounded border border-warn/40 px-1.5 font-mono text-[10px] text-warn">GPU</span> : null}
              </div>
              <div className="space-y-1.5">
                <Bar used={cpu} total={node.cpu} icon={<Cpu size={12} aria-label="CPU" />} />
                <Bar used={mem} total={node.mem} icon={<MemoryStick size={12} aria-label="Memory" />} />
              </div>
              <div className="mt-3 flex min-h-8 flex-wrap gap-1.5">
                {pods.map((pod) => (
                  <PodChip
                    key={pod.id}
                    pod={pod}
                    onClick={() => {
                      unschedule(pod.id);
                    }}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-center text-xs text-subtle">Tap a scheduled pod to send it back to the queue.</p>
    </div>
  );
}
