/**
 * components/site/MarqueeBar.tsx — Admin → Marquee's lines, each a thin
 * scrolling strip under the header. Ported from kalamari.arts'
 * MarqueeBanner.
 *
 * The movement is CSS (`.marquee-*` in app/globals.css): the track holds two
 * identical halves and slides by half its width, so the loop has no seam.
 * The line is read once from a hidden copy (the moving text is hidden from
 * screen readers), each strip has a Pause button (moving text must be
 * stoppable), and with reduced motion it holds still and scrolls by hand.
 *
 * The lines arrive from the server, already filtered to today, so the strip
 * is in the first paint and never pushes the page down later.
 */
"use client";

import { Pause, Play } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { MarqueeItem } from "@/lib/content/types";
import { marqueeFontSize, marqueeSpeed } from "@/lib/marquee";

/** Copies of the text in each half of the track: short lines need several to cross a wide screen. */
function repeatCount(text: string): number {
  return Math.min(12, Math.max(2, Math.ceil(90 / Math.max(text.length, 1))));
}

function MarqueeLine({ item }: { item: MarqueeItem }) {
  const [paused, setPaused] = useState(false);
  const copies = repeatCount(item.text);

  const half = (
    <div className="marquee-half">
      {Array.from({ length: copies }, (_, i) => (
        <span key={i} className="marquee-item">
          <span className="marquee-text">{item.text}</span>
          <span className="marquee-sep" aria-hidden="true">
            {item.separator}
          </span>
        </span>
      ))}
    </div>
  );

  const body = (
    <>
      <span className="sr-only">{item.text}</span>
      <div className="marquee-viewport" aria-hidden="true">
        <div className="marquee-track" style={{ animationDuration: `${marqueeSpeed(item.speed)}s`, animationPlayState: paused ? "paused" : undefined }}>
          {half}
          {half}
        </div>
      </div>
    </>
  );

  const external = item.url ? /^https?:\/\//i.test(item.url) : false;

  return (
    <div
      className="marquee-bar"
      data-pause-on-hover={item.pauseOnHover ? "true" : "false"}
      style={{ backgroundColor: item.backgroundColor, color: item.textColor, ["--marquee-fs" as string]: marqueeFontSize(item.size) }}
    >
      {item.url ? (
        <Link href={item.url} className="marquee-link" {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
          {body}
        </Link>
      ) : (
        body
      )}
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        className="marquee-toggle"
        style={{ backgroundColor: item.backgroundColor }}
        aria-label={paused ? `Play the moving text: ${item.text}` : `Pause the moving text: ${item.text}`}
        aria-pressed={paused}
      >
        {paused ? <Play size={12} aria-hidden="true" /> : <Pause size={12} aria-hidden="true" />}
      </button>
    </div>
  );
}

export function MarqueeBar({ items }: { items: MarqueeItem[] }) {
  if (items.length === 0) return null;
  return (
    <div role="region" aria-label="Announcements">
      {items.map((item) => (
        <MarqueeLine key={item.id} item={item} />
      ))}
    </div>
  );
}
