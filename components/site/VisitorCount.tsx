/**
 * components/site/VisitorCount.tsx — "1,234 visitors" in the footer
 * (Settings → Features → Visitor count; lib/visitors.ts counts).
 *
 * Asks /api/visitors once per page view: a browser's first visit is counted
 * there, every other call just reads the total. The pill has its width from
 * the start, so the number arriving never moves anything; if the count
 * can't be had, it stays empty rather than disappearing.
 */
"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export function VisitorCount({ className }: { className?: string }) {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/visitors", { method: "POST" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { count?: unknown } | null) => {
        if (!cancelled && typeof data?.count === "number") setCount(data.count);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <span
      className={cn("inline-flex h-8 min-w-[9.5rem] items-center justify-center gap-2 rounded-full border px-3.5 font-mono text-xs tabular-nums text-muted", className)}
      aria-live="polite"
    >
      <span className="relative flex size-2 items-center justify-center" aria-hidden="true">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent/60 motion-reduce:animate-none" />
        <span className="relative inline-flex size-1.5 rounded-full bg-accent" />
      </span>
      {count === null ? <span className="text-subtle">counting…</span> : <span>
          {count.toLocaleString("en-US")} {count === 1 ? "visitor" : "visitors"}
        </span>}
    </span>
  );
}
