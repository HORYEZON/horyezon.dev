/**
 * components/site/AvailabilityBadge.tsx — "● Available for new projects".
 *
 * Set in Admin → Settings → Availability: open (green, pulsing), limited
 * (amber) or closed (grey).
 */
import { StatusDot } from "@/components/ui/Badge";
import type { Availability } from "@/lib/content/site";
import type { Tone } from "@/lib/content/labels";
import { cn } from "@/lib/utils";

const TONES: Record<Availability["status"], Tone> = { open: "ok", limited: "warn", closed: "idle" };

export function AvailabilityBadge({ availability, className }: { availability: Availability; className?: string }) {
  const tone = TONES[availability.status];
  return (
    <span className={cn("inline-flex items-center gap-2 font-mono text-xs text-muted", className)}>
      <StatusDot tone={tone} pulse={tone === "ok"} />
      {availability.note}
    </span>
  );
}
