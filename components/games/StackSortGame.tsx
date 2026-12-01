/**
 * components/games/StackSortGame.tsx — Where Does It Belong?
 *
 * Twelve logos to put in four places: Frontend, Backend, Database, DevOps.
 * Drag a logo onto a place, or tap it and then tap the place (that works
 * everywhere, with a keyboard too). Tap a placed logo to take it back (or,
 * while holding another, to put that one in the same place).
 * "Check" sends the placements; the server says which were right.
 */
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { DOMAINS, DOMAIN_LABELS, type Domain, type SortItem } from "@/lib/games/logoquiz";
import { cn } from "@/lib/utils";
import { LOGO_CREDIT, LogoGlyph } from "./LogoGlyph";

type Props = { items: SortItem[]; onDone: (placements: Record<string, Domain>) => void };

export function StackSortGame({ items, onDone }: Props) {
  const [placements, setPlacements] = useState<Record<string, Domain>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const pool = items.filter((item) => !placements[item.slug]);
  const done = pool.length === 0;

  const place = (slug: string, domain: Domain) => {
    setPlacements((current) => ({ ...current, [slug]: domain }));
    setSelected(null);
  };
  const unplace = (slug: string) => {
    setPlacements((current) => {
      const next = { ...current };
      delete next[slug];
      return next;
    });
    setSelected(slug);
  };

  const chip = (item: SortItem, placed: boolean) => (
    <button
      key={item.slug}
      type="button"
      draggable
      onDragStart={(event) => event.dataTransfer.setData("text/plain", item.slug)}
      onClick={(event) => {
        // The chip handles its own tap; the place around it mustn't also get it.
        event.stopPropagation();
        // Holding another logo: a tap on a placed one means "put mine here", not "take this back".
        if (placed && selected && selected !== item.slug) return place(selected, placements[item.slug]);
        if (placed) return unplace(item.slug);
        setSelected(selected === item.slug ? null : item.slug);
      }}
      aria-pressed={!placed ? selected === item.slug : undefined}
      title={placed ? "Take it back" : "Pick it up"}
      className={cn(
        "flex items-center gap-2 rounded-xl border bg-panel px-2 py-1.5 text-left text-xs transition-colors",
        selected === item.slug ? "border-accent ring-2 ring-accent/30" : "hover:border-line-strong"
      )}
    >
      <LogoGlyph path={item.path} hex={item.hex} size={30} className="rounded-lg" />
      <span className="font-medium">{item.title}</span>
    </button>
  );

  return (
    <div>
      <p className="text-center font-mono text-xs text-subtle">
        {items.length - pool.length} / {items.length} placed{selected ? " · now tap a place" : ""}
      </p>

      <div className="mt-4 flex min-h-[3.5rem] flex-wrap justify-center gap-2 rounded-2xl border border-dashed p-3" aria-label="Logos to place">
        {pool.length ? pool.map((item) => chip(item, false)) : <span className="self-center text-xs text-subtle">All placed. Check when you&apos;re sure.</span>}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {DOMAINS.map((domain) => {
          const inside = items.filter((item) => placements[item.slug] === domain);
          return (
            <div
              key={domain}
              role="button"
              tabIndex={0}
              aria-label={`Put it in ${DOMAIN_LABELS[domain]}`}
              onClick={() => selected && place(selected, domain)}
              onKeyDown={(event) => {
                if ((event.key === "Enter" || event.key === " ") && selected) {
                  event.preventDefault();
                  place(selected, domain);
                }
              }}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                const slug = event.dataTransfer.getData("text/plain");
                if (slug) place(slug, domain);
              }}
              className={cn("min-h-[7rem] rounded-2xl border p-3 transition-colors", selected ? "cursor-pointer border-accent/50 bg-accent/5" : "bg-panel/40")}
            >
              <p className="kicker">{DOMAIN_LABELS[domain]}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {inside.map((item) => chip(item, true))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex justify-center">
        <Button disabled={!done} onClick={() => onDone(placements)}>
          Check
        </Button>
      </div>
      <p className="mt-6 text-center text-[11px] text-subtle">{LOGO_CREDIT}</p>
    </div>
  );
}
