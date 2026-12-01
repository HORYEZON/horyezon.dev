/**
 * components/gear/GearCard.tsx — one piece of the setup, on /gear and (small)
 * on About.
 *
 * The photo (or an icon for its heading when there's none yet), the name and
 * brand, quick facts as chips, why it's the one (Markdown), and the "Where I
 * bought it" button. An affiliate link says so beside the button and is
 * marked rel="sponsored" for search engines.
 */
import { AppWindow, Armchair, ArrowUpRight, Backpack, Camera, Headphones, Laptop, Monitor, Mouse, Router, type LucideIcon } from "lucide-react";
import { Markdown } from "@/components/ui/Markdown";
import type { GearItem } from "@/lib/content/types";
import { cn } from "@/lib/utils";

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Computer: Laptop,
  Displays: Monitor,
  "Desk & chair": Armchair,
  Input: Mouse,
  Audio: Headphones,
  "Camera & light": Camera,
  "Network & power": Router,
  Software: AppWindow,
  "Everyday carry": Backpack,
};

function Picture({ item, className }: { item: GearItem; className?: string }) {
  const Icon = CATEGORY_ICONS[item.category] ?? Laptop;
  return (
    <div className={cn("flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl border bg-raised/50", className)}>
      {item.photo ? (
        // Pre-sized images from R2 (or a pasted URL); the box keeps the layout steady while it loads.
        // eslint-disable-next-line @next/next/no-img-element -- images are served as uploaded (next.config: unoptimized)
        <img src={item.photo} alt={item.name} loading="lazy" decoding="async" className="size-full object-contain p-4" />
      ) : (
        <Icon size={36} strokeWidth={1.4} className="text-subtle" aria-hidden="true" />
      )}
    </div>
  );
}

export function GearCard({ item }: { item: GearItem }) {
  return (
    <article className="flex h-full flex-col rounded-2xl border bg-panel/40 p-5">
      <Picture item={item} />
      <h3 className="mt-4 text-lg font-semibold tracking-tight">{item.name}</h3>
      {item.brand ? <p className="text-sm text-subtle">{item.brand}</p> : null}
      {item.specs.length ? (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Quick facts">
          {item.specs.map((spec) => (
            <li key={spec} className="rounded-full border px-2.5 py-0.5 font-mono text-[11px] text-muted">
              {spec}
            </li>
          ))}
        </ul>
      ) : null}
      {item.details ? <Markdown source={item.details} className="mt-3 space-y-2 text-sm leading-relaxed text-muted" /> : null}
      {item.shopUrl ? (
        <p className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-5">
          <a
            href={item.shopUrl}
            target="_blank"
            rel={item.affiliate ? "sponsored noopener noreferrer" : "noopener noreferrer"}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-strong bg-panel px-3 text-sm font-medium transition-colors hover:bg-raised"
          >
            Where I bought it{item.shopName ? `: ${item.shopName}` : ""} <ArrowUpRight size={14} aria-hidden="true" />
          </a>
          {item.affiliate ? <span className="font-mono text-[11px] text-subtle">affiliate link</span> : null}
        </p>
      ) : null}
    </article>
  );
}

/** The small version for About: picture and name. */
export function GearTile({ item }: { item: GearItem }) {
  return (
    <div>
      <Picture item={item} className="rounded-lg" />
      <p className="mt-2 text-sm font-medium">{item.name}</p>
      <p className="text-xs text-subtle">{item.category}</p>
    </div>
  );
}
