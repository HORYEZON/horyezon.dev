/**
 * components/games/Leaderboard.tsx — a game's top ten.
 */
import type { LeaderboardEntry } from "@/lib/games/catalog";
import { cn, formatDay } from "@/lib/utils";

export function Leaderboard({ entries, compact = false }: { entries: LeaderboardEntry[]; compact?: boolean }) {
  if (entries.length === 0) {
    return <p className="text-sm text-subtle">No scores yet. Be the first.</p>;
  }
  return (
    <ol className={cn("divide-y", !compact && "rounded-xl border")}>
      {entries.map((entry, i) => (
        <li key={`${entry.name}-${entry.createdAt}`} className={cn("flex items-center gap-3 text-sm", compact ? "py-1.5" : "px-4 py-2.5")}>
          <span className={cn("w-6 font-mono text-xs", i === 0 ? "text-accent-text" : "text-subtle")}>{i + 1}</span>
          <span className="min-w-0 flex-1 truncate">{entry.name}</span>
          <span className="font-mono text-sm tabular-nums">{entry.score.toLocaleString("en-US")}</span>
          {!compact ? <span className="hidden w-24 text-right font-mono text-xs text-subtle sm:inline">{formatDay(entry.createdAt)}</span> : null}
        </li>
      ))}
    </ol>
  );
}
