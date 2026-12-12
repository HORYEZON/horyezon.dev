/**
 * components/museum/DoorList.tsx — the Museum Room's doors in 2D.
 *
 * Always rendered on /museum, under the 3D room. It's what search engines,
 * screen readers and devices without WebGL get, and the "Skip 3D" view.
 * Each door is a real link to the same place its 3D door opens, with the
 * same words and colour (the Scene editor's, v1.5); a door locked there is
 * no link here either, just its message.
 */
import { ArrowUpRight, Lock } from "lucide-react";
import Link from "next/link";
import { StatusBadge } from "@/components/ui/Badge";
import type { Door } from "@/lib/museum/doors";
import { cn } from "@/lib/utils";

export function DoorList({ doors, highlight }: { doors: Door[]; highlight?: string }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {doors.map((door) => {
        const inner = (
          <>
            {/* The door itself: a tall panel with its lamp and handle. */}
            <span
              aria-hidden="true"
              className="relative mx-auto block h-40 w-24 rounded-t-[2.5rem] border-2 bg-panel transition-transform duration-300 group-hover:-translate-y-1"
              style={{ borderColor: door.accentColor }}
            >
              <span className="absolute left-1/2 top-3 size-2 -translate-x-1/2 rounded-full" style={{ backgroundColor: door.accentColor, boxShadow: `0 0 12px ${door.accentColor}` }} />
              <span className="absolute right-2.5 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full bg-fg/60" />
              {door.comingSoon || door.locked ? <Lock size={16} className="absolute bottom-4 left-1/2 -translate-x-1/2 text-subtle" /> : null}
            </span>
            <span className="mt-5 flex items-center justify-between gap-3">
              <span className="font-semibold tracking-tight">{door.name}</span>
              <StatusBadge status={door.status} />
            </span>
            <span className="mt-2 block text-sm leading-relaxed text-muted">{door.description || door.tagline}</span>
            <span className="mt-4 inline-flex items-center gap-1 font-mono text-xs text-subtle">
              {door.locked ? `${door.maintenance ? "Under maintenance" : "Locked"} · ${door.lockedMessage}` : door.comingSoon ? "Coming soon · read the case study" : (
                <>
                  Enter {new URL(door.href).host} <ArrowUpRight size={13} aria-hidden="true" />
                </>
              )}
            </span>
          </>
        );
        const className = cn(
          "group block h-full rounded-2xl border bg-panel/40 p-6 transition-colors hover:border-line-strong hover:bg-panel",
          highlight === door.slug && "border-accent/70"
        );
        return (
          <li key={door.slug}>
            {door.locked ? (
              <div className={cn(className, "hover:border-line hover:bg-panel/40")}>{inner}</div>
            ) : door.external ? (
              <a href={door.href} className={className}>
                {inner}
              </a>
            ) : (
              <Link href={door.href} className={className}>
                {inner}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
