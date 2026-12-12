/**
 * components/status/StatusParts.tsx — the pieces that show a status check:
 * the state of one target, the overall line, and the 30-day uptime bars.
 *
 * Used by /status, and (the overall line) the footer. Server components.
 */
import { StatusDot } from "@/components/ui/Badge";
import type { Tone } from "@/lib/content/labels";
import { SELF, type CheckResult, type OverallState, type UptimeDay } from "@/lib/status/types";
import { dayTone, uptimePercent } from "@/lib/status/uptime";
import { cn } from "@/lib/utils";

/** Up, down, or (this site only) degraded: its database is out, the pages still serve. */
export function checkState(result: CheckResult): { label: string; tone: Tone } {
  if (result.ok) return { label: "Up", tone: "ok" };
  return result.target === SELF ? { label: "Degraded", tone: "warn" } : { label: "Down", tone: "down" };
}

export const OVERALL: Record<OverallState, { label: string; tone: Tone }> = {
  up: { label: "All systems operational", tone: "ok" },
  partial: { label: "Partial outage", tone: "warn" },
  down: { label: "Major outage", tone: "down" },
  unknown: { label: "Not checked yet", tone: "idle" },
  maintenance: { label: "Some products under maintenance", tone: "warn" },
};

const manilaTime = new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** "Nov 30, 2:05 PM" in Manila time. */
export function formatChecked(iso: string): string {
  return manilaTime.format(new Date(iso));
}

const BAR: Record<ReturnType<typeof dayTone>, string> = {
  none: "bg-line-strong",
  up: "bg-ok/80",
  partial: "bg-warn",
  down: "bg-down",
};

const shortDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** 30 thin bars, oldest on the left. A bar's tooltip has that day's count. */
export function UptimeBars({ days, className }: { days: UptimeDay[]; className?: string }) {
  const percent = uptimePercent(days);
  if (percent === null) return null;
  return (
    <div className={className}>
      <div className="flex h-7 items-stretch gap-[2px]" aria-hidden="true">
        {days.map((day) => (
          <span
            key={day.day}
            title={`${shortDay.format(new Date(`${day.day}T00:00:00Z`))}: ${day.total ? `${day.up} of ${day.total} checks up` : "no checks"}`}
            className={cn("flex-1 rounded-[2px]", BAR[dayTone(day)])}
          />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[11px] text-subtle">
        <span>30 days ago</span>
        <span>
          <span className="sr-only">Uptime over the last 30 days: </span>
          {percent}% up
        </span>
        <span>today</span>
      </div>
    </div>
  );
}

/** The one line at the top of /status, or in the footer. */
export function OverallLine({ state, className }: { state: OverallState; className?: string }) {
  const overall = OVERALL[state];
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <StatusDot tone={overall.tone} pulse={state === "up"} />
      {overall.label}
    </span>
  );
}
