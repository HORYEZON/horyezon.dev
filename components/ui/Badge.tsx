/**
 * components/ui/Badge.tsx — small status pills and the dot inside them.
 *
 *   <StatusDot tone="ok" pulse />            a live green dot
 *   <StatusBadge status="LIVE" />            "● Live", coloured by lib/content/labels.ts
 *   <Chip>Next.js 15</Chip>                  a stack/technology tag
 */
import type { ReactNode } from "react";
import { PROJECT_STATUS_META, TONE_DOT, TONE_TEXT, type Tone } from "@/lib/content/labels";
import type { ProjectStatus } from "@/lib/content/types";
import { cn } from "@/lib/utils";

export function StatusDot({ tone, pulse = false, className }: { tone: Tone; pulse?: boolean; className?: string }) {
  return (
    <span className={cn("relative inline-flex size-2 shrink-0", className)} aria-hidden="true">
      {pulse ? (
        <span className={cn("absolute inset-0 rounded-full animate-status-ping", TONE_DOT[tone])} />
      ) : null}
      <span className={cn("relative inline-flex size-2 rounded-full", TONE_DOT[tone])} />
    </span>
  );
}

export function StatusBadge({ status, className }: { status: ProjectStatus; className?: string }) {
  const meta = PROJECT_STATUS_META[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wider",
        TONE_TEXT[meta.tone],
        className
      )}
      title={meta.description}
    >
      <StatusDot tone={meta.tone} pulse={meta.tone === "ok"} />
      {meta.label}
    </span>
  );
}

export function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-xs text-muted", className)}>
      {children}
    </span>
  );
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded border border-line-strong bg-raised px-1 font-mono text-[11px] text-muted",
        className
      )}
    >
      {children}
    </kbd>
  );
}
